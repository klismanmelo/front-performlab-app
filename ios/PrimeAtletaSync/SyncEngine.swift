import Foundation
import HealthKit

enum SyncKind {
    /// Disparado pelo iOS (Saúde avisou, atualização em segundo plano) ou ao abrir o app.
    case automatic
    /// Botão "Sincronizar agora".
    case manual
    /// Botão "Reenviar últimos 45 dias".
    case full
}

struct SyncOutcome {
    let succeeded: Bool
    static let skipped = SyncOutcome(succeeded: true)
}

/// Decide a janela, lê o Saúde e envia. Um envio por vez: chamadas que chegam
/// durante um envio esperam por ele em vez de começar outro.
actor SyncEngine {
    static let shared = SyncEngine()

    /// Primeiro envio: 45 dias, para o servidor já ter a média de 28 dias.
    private let firstWindowDays = 45.0
    /// Sempre reenvia ao menos 2 dias: o sono e a VFC da noite chegam atrasados.
    private let overlapDays = 2.0
    /// Envios automáticos com menos que isso de intervalo são pulados.
    private let minimumInterval: TimeInterval = 10 * 60

    private var running: Task<SyncOutcome, Never>?

    @discardableResult
    func sync(_ kind: SyncKind) async -> SyncOutcome {
        if let running { return await running.value }
        guard Settings.isConnected, HealthReader.isAvailable else { return .skipped }
        if kind == .automatic, let last = Settings.lastAttempt, Date().timeIntervalSince(last) < minimumInterval {
            return .skipped
        }

        let task = Task { await self.run(kind) }
        running = task
        let outcome = await task.value
        running = nil
        return outcome
    }

    private func run(_ kind: SyncKind) async -> SyncOutcome {
        await AppState.shared.setSyncing(true)
        defer { Task { await AppState.shared.setSyncing(false) } }

        let end = Date()
        let day: TimeInterval = 24 * 3600
        let start: Date
        if kind == .full || Settings.lastSuccess == nil {
            start = end.addingTimeInterval(-firstWindowDays * day)
        } else {
            let fromLast = Settings.lastSuccess!.addingTimeInterval(-overlapDays * day)
            start = max(min(fromLast, end.addingTimeInterval(-overlapDays * day)), end.addingTimeInterval(-firstWindowDays * day))
        }
        Settings.lastAttempt = end

        // Treinos (intervalado e personalizado) feitos sem internet vão junto com o Apple Health
        // (inclusive quando o Saúde falha, por exemplo com o iPhone bloqueado).
        defer {
            Task {
                await IntervalQueue.shared.flush()
                await CustomWorkoutQueue.shared.flush()
            }
        }

        do {
            let payload = try await HealthReader.shared.payload(from: start, to: end)
            let result = try await APIClient.upload(payload)
            Settings.lastSuccess = end
            Settings.lastError = nil
            Settings.lastSummary = Self.summary(result)
            await AppState.shared.reload()
            return SyncOutcome(succeeded: true)
        } catch {
            Settings.lastError = Self.message(for: error)
            await AppState.shared.reload()
            return SyncOutcome(succeeded: false)
        }
    }

    private static func summary(_ r: APIClient.ImportResponse) -> String {
        let days = r.days == 1 ? "1 dia" : "\(r.days) dias"
        let workouts = r.workouts ?? 0
        if workouts == 0 { return "\(days) atualizados" }
        return "\(days) e \(workouts == 1 ? "1 treino" : "\(workouts) treinos") atualizados"
    }

    private static func message(for error: Error) -> String {
        if let hk = error as? HKError, hk.code == .errorDatabaseInaccessible {
            // O Saúde fica trancado com o iPhone bloqueado. Tenta de novo depois.
            return "O iPhone estava bloqueado. O app tenta de novo na próxima vez."
        }
        if let url = error as? URLError {
            switch url.code {
            case .notConnectedToInternet: return "Sem internet. O app tenta de novo depois."
            case .cannotConnectToHost, .cannotFindHost, .timedOut:
                return "Não deu para falar com o servidor do Prime Atleta. Ele está ligado e no mesmo endereço?"
            default: break
            }
        }
        return error.localizedDescription
    }
}

/// Pede ao Saúde para acordar o app quando chegar dado novo (sono, VFC,
/// FC de repouso, peso, água e treinos). O iOS decide a hora exata: em geral
/// de hora em hora, e logo depois de um treino.
final class HealthObservers {
    static let shared = HealthObservers()
    private var started = false

    private let types: [(HKSampleType, HKUpdateFrequency)] = [
        (HKObjectType.workoutType(), .immediate),
        (HKCategoryType(.sleepAnalysis), .hourly),
        (HKQuantityType(.heartRateVariabilitySDNN), .hourly),
        (HKQuantityType(.restingHeartRate), .hourly),
        (HKQuantityType(.bodyMass), .hourly),
        (HKQuantityType(.dietaryWater), .hourly),
    ]

    /// Chamado no lançamento do app e de novo depois que o atleta libera o Saúde.
    func start() {
        guard HealthReader.isAvailable else { return }
        let store = HealthReader.shared.store
        if !started {
            started = true
            for (type, _) in types {
                let query = HKObserverQuery(sampleType: type, predicate: nil) { _, completion, error in
                    guard error == nil else { completion(); return }
                    Task {
                        await SyncEngine.shared.sync(.automatic)
                        completion()
                    }
                }
                store.execute(query)
            }
        }
        // Pode repetir sem problema: o iOS só guarda o pedido mais recente.
        for (type, frequency) in types {
            store.enableBackgroundDelivery(for: type, frequency: frequency) { _, _ in }
        }
    }
}
