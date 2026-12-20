import Foundation
import HealthKit
import Observation
import WatchKit

/// Timer do treino intervalado no pulso.
///
/// Mesma conta do timer do iPhone: o tempo sai do relógio (início, pausas e o
/// que foi pulado), não de uma contagem, e o estado fica gravado no Watch.
/// Os avisos são por vibração (e o som do Watch, se não estiver no silencioso):
/// - começa o tiro: toque forte de "começar";
/// - começa o descanso: toque de "parar";
/// - 3, 2, 1 antes da troca: cliques;
/// - fim: toque de sucesso.
///
/// Enquanto o timer roda, o `WorkoutManager` grava o treino no Saúde (FC e
/// calorias ao vivo). Com o treino gravando, o watchOS deixa o app rodando e
/// vibrando mesmo com o pulso abaixado.
@MainActor
@Observable
final class WatchIntervalTimer {
    static let shared = WatchIntervalTimer()

    struct Run: Codable {
        /// Id do registro, gerado no Watch: o servidor usa para não duplicar.
        let id: String
        let protocolSlug: String
        let startedAt: Date
        var pausedSec: Double = 0
        var pausedAt: Date?
        var skippedSec: Double = 0
        var endedAt: Date?
    }

    private(set) var run: Run? {
        didSet { persist() }
    }
    private(set) var now = Date()

    @ObservationIgnored private var ticker: Timer?
    @ObservationIgnored private var lastCue = ""
    /// Início do tiro em andamento (para marcar o segmento no treino do Saúde).
    @ObservationIgnored private var workStartedAt: Date?
    /// Treino salvo no Saúde, para apagar se o atleta descartar.
    @ObservationIgnored private var savedWorkout: HKWorkout?
    private static let storageKey = "intervalRunWatch"

    private let workout = WorkoutManager.shared

    init() {
        if let data = UserDefaults.standard.data(forKey: Self.storageKey),
           let saved = try? JSONDecoder().decode(Run.self, from: data),
           IntervalProtocol.find(saved.protocolSlug) != nil,
           Date().timeIntervalSince(saved.startedAt) < 6 * 3600 {
            run = saved
            if saved.endedAt == nil, saved.pausedAt == nil { startTicker() }
        }
    }

    var proto: IntervalProtocol? { run.flatMap { IntervalProtocol.find($0.protocolSlug) } }
    var isActive: Bool { run != nil }
    var isFinished: Bool { run?.endedAt != nil }
    var isPaused: Bool { run?.pausedAt != nil }

    var elapsed: Double {
        guard let run else { return 0 }
        return Self.elapsed(run, at: now)
    }

    /// Segundos do protocolo já passados em `date`.
    func elapsed(at date: Date) -> Double {
        guard let run else { return 0 }
        return Self.elapsed(run, at: date)
    }

    private static func elapsed(_ run: Run, at date: Date) -> Double {
        let end = min(date, run.endedAt ?? date)
        let paused = run.pausedAt.map { max(0, end.timeIntervalSince($0)) } ?? 0
        return end.timeIntervalSince(run.startedAt) - run.pausedSec - paused + run.skippedSec
    }

    func state(at date: Date) -> IntervalProtocol.PhaseState? {
        guard let proto else { return nil }
        return IntervalProtocol.phase(at: elapsed(at: date), in: proto.timeline)
    }

    var work: [IntervalWork] {
        guard let proto else { return [] }
        return IntervalProtocol.workDone(at: elapsed, in: proto.timeline)
    }

    // MARK: - Comandos

    func start(_ p: IntervalProtocol) {
        lastCue = ""
        workStartedAt = nil
        savedWorkout = nil
        now = Date()
        let r = Run(id: UUID().uuidString.lowercased(), protocolSlug: p.slug, startedAt: now)
        run = r
        WKInterfaceDevice.current().play(.start)
        startTicker()
        Task { await workout.start(at: r.startedAt) }
    }

    /// O app reabriu com um treino em andamento (o watchOS devolve a sessão).
    func recoverWorkout() {
        guard run != nil, !isFinished else { return }
        workout.recover()
        if !isPaused { startTicker() }
    }

    func togglePause() {
        guard var r = run, r.endedAt == nil else { return }
        now = Date()
        if let at = r.pausedAt {
            r.pausedSec += now.timeIntervalSince(at)
            r.pausedAt = nil
            run = r
            workout.resume()
            startTicker()
        } else {
            r.pausedAt = now
            run = r
            workout.pause()
            stopTicker()
        }
        WKInterfaceDevice.current().play(.click)
    }

    /// Pula o resto do descanso (ou da preparação). Tiro não se pula.
    func skipRest() {
        guard var r = run, r.endedAt == nil, r.pausedAt == nil,
              let state = state(at: Date()), state.phase.kind != .work else { return }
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
        endWorkout(at: now)
    }

    /// Salva com o RPE: vira um registro que vai para o iPhone (e dele ao servidor).
    func save(rpe: Int?) {
        guard let run, let end = run.endedAt, let proto else { return }
        let work = self.work
        let record = IntervalRecord(
            id: run.id,
            protocolSlug: proto.slug,
            title: proto.name,
            startedAt: run.startedAt,
            endedAt: end,
            work: work,
            rounds: proto.roundsCompleted(work),
            roundsPlanned: proto.rounds,
            rpe: rpe,
            notes: "Feito no Apple Watch",
            sentAt: nil
        )
        if work.isEmpty {
            // Encerrou na preparação: não houve treino.
            discard()
            return
        }
        PhoneLink.shared.send(record)
        reset()
    }

    /// Descarta: nada vai para o iPhone e o treino sai do Saúde.
    func discard() {
        if workout.isRunning {
            workout.discard()
        } else if let savedWorkout {
            Task { await workout.delete(savedWorkout) }
        }
        reset()
    }

    private func reset() {
        stopTicker()
        savedWorkout = nil
        workStartedAt = nil
        run = nil
    }

    // MARK: - Relógio

    private func startTicker() {
        stopTicker()
        let timer = Timer(timeInterval: 0.25, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.tick() }
        }
        RunLoop.main.add(timer, forMode: .common)
        ticker = timer
        tick()
    }

    private func stopTicker() {
        ticker?.invalidate()
        ticker = nil
    }

    private func tick() {
        now = Date()
        guard var r = run, r.endedAt == nil, r.pausedAt == nil, let proto, let state = state(at: now) else { return }
        if state.done {
            let end = r.startedAt.addingTimeInterval(proto.totalSec + r.pausedSec - r.skippedSec)
            r.endedAt = end
            run = r
            stopTicker()
            WKInterfaceDevice.current().play(.success)
            endWorkout(at: end)
            return
        }
        let left = Int(state.remaining.rounded(.up))
        let cue = "\(state.index):\(left)"
        guard cue != lastCue else { return }
        let newPhase = !lastCue.isEmpty && !lastCue.hasPrefix("\(state.index):")
        let firstTick = lastCue.isEmpty
        lastCue = cue
        if newPhase || firstTick {
            if newPhase {
                WKInterfaceDevice.current().play(state.phase.kind == .work ? .start : .stop)
            }
            trackSegment(entering: state.phase)
        } else if (1...3).contains(left) {
            WKInterfaceDevice.current().play(.click)
        }
    }

    /// Marca no treino do Saúde o tiro que acabou de terminar.
    private func trackSegment(entering phase: IntervalProtocol.Phase) {
        if let start = workStartedAt {
            workout.addSegment(from: start, to: now)
            workStartedAt = nil
        }
        if phase.kind == .work { workStartedAt = now }
    }

    private func endWorkout(at end: Date) {
        if let start = workStartedAt {
            workout.addSegment(from: start, to: end)
            workStartedAt = nil
        }
        guard let id = run?.id else { return }
        Task {
            let saved = await workout.finish(at: end, recordId: id)
            self.savedWorkout = saved
        }
    }

    private func persist() {
        if let run, let data = try? JSONEncoder().encode(run) {
            UserDefaults.standard.set(data, forKey: Self.storageKey)
        } else {
            UserDefaults.standard.removeObject(forKey: Self.storageKey)
        }
    }
}
