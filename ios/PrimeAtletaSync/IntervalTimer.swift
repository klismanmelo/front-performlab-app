import AVFoundation
import Foundation
import Observation
import UIKit
import UserNotifications

/// Lista dos treinos intervalados do iPhone para a tela (enviados e esperando internet).
@MainActor
@Observable
final class IntervalStore {
    static let shared = IntervalStore()

    private(set) var records: [IntervalRecord] = []

    var pendingCount: Int { records.filter { $0.sentAt == nil }.count }

    init() {
        Task { self.records = await IntervalQueue.shared.all }
    }

    func setRecords(_ records: [IntervalRecord]) {
        self.records = records
    }

    /// Guarda o treino no iPhone (antes de qualquer envio).
    func add(_ record: IntervalRecord) async {
        records = await IntervalQueue.shared.add(record)
    }

    /// Tenta enviar agora; sem internet, fica para o próximo envio do Apple Health.
    func send() async {
        await IntervalQueue.shared.flush()
        await HomeStore.shared.refresh()
    }

    func clear() async {
        await IntervalQueue.shared.clear()
        records = []
    }
}

/// Timer do treino intervalado.
///
/// O tempo sai do relógio (início, pausas e o que foi pulado), não de uma
/// contagem de ticks: se o iPhone travar a tela ou o app for para segundo
/// plano, ao voltar o timer está no ponto certo. O estado fica gravado no
/// iPhone, então até fechar o app no meio do treino não perde nada.
///
/// Avisos: bipe e vibração nos 3-2-1 e na troca, e a voz ("Corre!",
/// "Descansa"). Os bipes tocam por cima da música e mesmo no modo silencioso.
/// Com o app em segundo plano, as trocas viram notificações agendadas.
@MainActor
@Observable
final class IntervalTimer {
    static let shared = IntervalTimer()

    struct Run: Codable {
        let protocolSlug: String
        /// Instante do "Começar".
        let startedAt: Date
        /// Tempo parado somado (s).
        var pausedSec: Double = 0
        var pausedAt: Date?
        /// Segundos pulados (só descanso e preparação).
        var skippedSec: Double = 0
        var endedAt: Date?
    }

    private(set) var run: Run? {
        didSet { persist() }
    }
    private(set) var now = Date()

    @ObservationIgnored private var ticker: Timer?
    @ObservationIgnored private var lastCue = ""
    @ObservationIgnored private let cues = IntervalCues()
    private static let storageKey = "intervalRun"

    init() {
        if let data = UserDefaults.standard.data(forKey: Self.storageKey),
           let saved = try? JSONDecoder().decode(Run.self, from: data),
           IntervalProtocol.find(saved.protocolSlug) != nil,
           Date().timeIntervalSince(saved.startedAt) < 6 * 3600 {
            run = saved
            if saved.endedAt == nil { startTicker() }
        }
    }

    var proto: IntervalProtocol? { run.flatMap { IntervalProtocol.find($0.protocolSlug) } }
    var isActive: Bool { run != nil }
    var isFinished: Bool { run?.endedAt != nil }
    var isPaused: Bool { run?.pausedAt != nil }

    /// Segundos do protocolo já passados.
    var elapsed: Double {
        guard let run else { return 0 }
        return Self.elapsed(run, at: now)
    }

    private static func elapsed(_ run: Run, at date: Date) -> Double {
        let end = min(date, run.endedAt ?? date)
        let paused = run.pausedAt.map { max(0, end.timeIntervalSince($0)) } ?? 0
        return end.timeIntervalSince(run.startedAt) - run.pausedSec - paused + run.skippedSec
    }

    var state: IntervalProtocol.PhaseState? {
        guard let proto else { return nil }
        return IntervalProtocol.phase(at: elapsed, in: proto.timeline)
    }

    var work: [IntervalWork] {
        guard let proto else { return [] }
        return IntervalProtocol.workDone(at: elapsed, in: proto.timeline)
    }

    // MARK: - Comandos

    func start(_ p: IntervalProtocol) {
        cues.prepare()
        IntervalNotifications.requestAccess()
        lastCue = ""
        now = Date()
        run = Run(protocolSlug: p.slug, startedAt: now)
        cues.beep(.start)
        cues.say("Prepare-se")
        startTicker()
    }

    func togglePause() {
        guard var r = run, r.endedAt == nil else { return }
        now = Date()
        if let at = r.pausedAt {
            r.pausedSec += now.timeIntervalSince(at)
            r.pausedAt = nil
            run = r
            startTicker()
        } else {
            r.pausedAt = now
            run = r
            stopTicker()
        }
    }

    /// Pula o resto do descanso (ou da preparação). Tiro não se pula.
    func skipRest() {
        guard var r = run, r.endedAt == nil, r.pausedAt == nil, let state, state.phase.kind != .work else { return }
        r.skippedSec += state.remaining
        run = r
        tick()
    }

    /// Encerra antes do fim: vale o que foi feito.
    func finish() {
        guard var r = run, r.endedAt == nil else { return }
        now = Date()
        if let at = r.pausedAt {
            r.pausedSec += now.timeIntervalSince(at)
            r.pausedAt = nil
        }
        r.endedAt = now
        run = r
        stopTicker()
    }

    /// Depois de salvar (ou descartar): volta ao começo.
    func reset() {
        stopTicker()
        run = nil
    }

    // MARK: - Relógio

    private func startTicker() {
        stopTicker()
        UIApplication.shared.isIdleTimerDisabled = true
        let timer = Timer(timeInterval: 0.2, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.tick() }
        }
        RunLoop.main.add(timer, forMode: .common)
        ticker = timer
        tick()
    }

    private func stopTicker() {
        ticker?.invalidate()
        ticker = nil
        UIApplication.shared.isIdleTimerDisabled = false
    }

    private func tick() {
        now = Date()
        guard var r = run, r.endedAt == nil, r.pausedAt == nil, let proto, let state else { return }
        if state.done {
            // Fim exato: quando o tempo do protocolo chegou ao total.
            r.endedAt = r.startedAt.addingTimeInterval(proto.totalSec + r.pausedSec - r.skippedSec)
            run = r
            stopTicker()
            cues.beep(.finish)
            cues.vibrate(.success)
            cues.say("Acabou! Treino completo.")
            return
        }
        let left = Int(state.remaining.rounded(.up))
        let cue = "\(state.index):\(left)"
        guard cue != lastCue else { return }
        let newPhase = !lastCue.isEmpty && !lastCue.hasPrefix("\(state.index):")
        lastCue = cue
        if newPhase {
            cues.beep(.change)
            cues.vibrate(state.phase.kind == .work ? .warning : .success)
            switch state.phase.kind {
            case .work: cues.say("Corre!")
            case .rest:
                let restText = state.phase.duration >= 60 ? "\(Int(state.phase.duration / 60)) minutos" : "\(Int(state.phase.duration)) segundos"
                cues.say("Descansa. \(restText).")
            case .prep: break
            }
        } else if (1...3).contains(left) {
            cues.beep(.count)
            cues.tap()
        }
    }

    // MARK: - Segundo plano

    /// O app foi para segundo plano: agenda as próximas trocas como notificação.
    func didEnterBackground() {
        guard let run, run.endedAt == nil, run.pausedAt == nil, let proto else { return }
        let elapsedNow = Self.elapsed(run, at: Date())
        IntervalNotifications.schedule(proto: proto, elapsed: elapsedNow)
    }

    /// De volta: as notificações não fazem mais falta.
    func didBecomeActive() {
        IntervalNotifications.cancel()
        if run?.endedAt == nil, run?.pausedAt == nil, run != nil { startTicker() }
    }

    private func persist() {
        if let run, let data = try? JSONEncoder().encode(run) {
            UserDefaults.standard.set(data, forKey: Self.storageKey)
        } else {
            UserDefaults.standard.removeObject(forKey: Self.storageKey)
        }
    }
}

/// Bipes, vibração e voz do timer.
@MainActor
final class IntervalCues {
    enum Beep {
        case start, count, change, finish

        var frequency: Double {
            switch self {
            case .count: return 660
            case .start, .change: return 1100
            case .finish: return 1320
            }
        }

        var duration: Double {
            switch self {
            case .count: return 0.15
            case .start: return 0.12
            case .change: return 0.45
            case .finish: return 0.8
            }
        }
    }

    private var players: [Beep: AVAudioPlayer] = [:]
    private let speech = AVSpeechSynthesizer()
    private let voice = AVSpeechSynthesisVoice(language: "pt-BR")

    /// Toca por cima da música (sem pausar) e mesmo com o iPhone no silencioso.
    func prepare() {
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        for beep in [Beep.start, .count, .change, .finish] where players[beep] == nil {
            players[beep] = try? AVAudioPlayer(data: Self.tone(frequency: beep.frequency, duration: beep.duration))
            players[beep]?.prepareToPlay()
        }
    }

    func beep(_ beep: Beep) {
        if players[beep] == nil { prepare() }
        players[beep]?.currentTime = 0
        players[beep]?.play()
    }

    func say(_ text: String) {
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = voice
        utterance.rate = 0.52
        speech.stopSpeaking(at: .immediate)
        speech.speak(utterance)
    }

    func vibrate(_ type: UINotificationFeedbackGenerator.FeedbackType) {
        UINotificationFeedbackGenerator().notificationOccurred(type)
    }

    func tap() {
        UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
    }

    /// WAV mono 16 bits com um seno curto (com rampa para não estalar).
    private static func tone(frequency: Double, duration: Double) -> Data {
        let rate = 44_100
        let count = Int(Double(rate) * duration)
        var samples = Data(capacity: count * 2)
        for i in 0..<count {
            let t = Double(i) / Double(rate)
            let fade = min(1, min(t / 0.01, (duration - t) / 0.03))
            let value = Int16(sin(2 * .pi * frequency * t) * fade * 0.6 * Double(Int16.max))
            withUnsafeBytes(of: value.littleEndian) { samples.append(contentsOf: $0) }
        }
        var data = Data()
        func append<T: FixedWidthInteger>(_ v: T) { withUnsafeBytes(of: v.littleEndian) { data.append(contentsOf: $0) } }
        data.append(contentsOf: Array("RIFF".utf8))
        append(UInt32(36 + samples.count))
        data.append(contentsOf: Array("WAVEfmt ".utf8))
        append(UInt32(16))
        append(UInt16(1)) // PCM
        append(UInt16(1)) // mono
        append(UInt32(rate))
        append(UInt32(rate * 2))
        append(UInt16(2))
        append(UInt16(16))
        data.append(contentsOf: Array("data".utf8))
        append(UInt32(samples.count))
        data.append(samples)
        return data
    }
}

/// Trocas de fase como notificação, para quando o app está em segundo plano
/// (tela travada no bolso). Sem permissão, o timer funciona igual, só sem esse aviso.
enum IntervalNotifications {
    private static let prefix = "intervalado-"

    static func requestAccess() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }

    static func schedule(proto: IntervalProtocol, elapsed: Double) {
        cancel()
        let center = UNUserNotificationCenter.current()
        let timeline = proto.timeline
        for (i, ph) in timeline.enumerated() where ph.start > elapsed && ph.kind != .prep {
            let content = UNMutableNotificationContent()
            switch ph.kind {
            case .work:
                content.title = "Corre! Round \(ph.round)/\(proto.rounds)"
                content.body = "Tiro de \(Int(ph.duration)) s"
            case .rest, .prep:
                content.title = "Descansa"
                content.body = ph.duration >= 60 ? "\(Int(ph.duration / 60)) min" : "\(Int(ph.duration)) s"
            }
            content.sound = .default
            content.interruptionLevel = .active
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, ph.start - elapsed), repeats: false)
            center.add(UNNotificationRequest(identifier: "\(prefix)\(i)", content: content, trigger: trigger))
        }
        // Fim do treino.
        let end = UNMutableNotificationContent()
        end.title = "Acabou! Treino completo"
        end.body = "Abra o app para salvar o RPE."
        end.sound = .default
        end.interruptionLevel = .active
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, proto.totalSec - elapsed), repeats: false)
        center.add(UNNotificationRequest(identifier: "\(prefix)fim", content: end, trigger: trigger))
    }

    static func cancel() {
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { requests in
            let ids = requests.map(\.identifier).filter { $0.hasPrefix(prefix) }
            center.removePendingNotificationRequests(withIdentifiers: ids)
        }
    }
}
