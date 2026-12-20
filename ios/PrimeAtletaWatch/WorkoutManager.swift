import Foundation
import HealthKit
import Observation

/// Grava o treino no Apple Watch como um treino de verdade (HKWorkoutSession),
/// igual ao app Treino da Apple: FC e calorias ao vivo, o app continua rodando
/// com o pulso abaixado e o treino fica salvo no Saúde, de onde o iPhone envia
/// ao Prime Atleta com a FC minuto a minuto.
///
/// Tipo: HIIT (`highIntensityIntervalTraining`). Cada tiro vira um segmento do
/// treino, e o id do registro do timer vai nos metadados
/// (`HKMetadataKeyExternalUUID`).
@MainActor
@Observable
final class WorkoutManager: NSObject {
    static let shared = WorkoutManager()

    let store = HKHealthStore()

    private(set) var heartRate: Int?
    private(set) var activeKcal: Int = 0
    private(set) var isRunning = false
    /// Último erro ao começar a gravar (sem permissão do Saúde, por exemplo).
    /// O timer funciona igual; só não grava FC.
    private(set) var lastError: String?

    @ObservationIgnored private var session: HKWorkoutSession?
    @ObservationIgnored private var builder: HKLiveWorkoutBuilder?

    /// O que o app grava e lê no Saúde do relógio.
    static let shareTypes: Set<HKSampleType> = [
        HKObjectType.workoutType(),
        HKQuantityType(.activeEnergyBurned),
        HKQuantityType(.heartRate),
    ]
    static let readTypes: Set<HKObjectType> = SleepReader.readTypes.union([
        HKObjectType.workoutType(),
        HKQuantityType(.activeEnergyBurned),
        HKQuantityType(.heartRate),
    ])

    func requestAuthorization() async {
        guard HKHealthStore.isHealthDataAvailable() else { return }
        try? await store.requestAuthorization(toShare: Self.shareTypes, read: Self.readTypes)
    }

    // MARK: - Treino

    func start(at date: Date) async {
        lastError = nil
        heartRate = nil
        activeKcal = 0
        await requestAuthorization()
        let config = HKWorkoutConfiguration()
        config.activityType = .highIntensityIntervalTraining
        config.locationType = .outdoor
        do {
            let session = try HKWorkoutSession(healthStore: store, configuration: config)
            let builder = session.associatedWorkoutBuilder()
            builder.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: config)
            attach(session: session, builder: builder)
            session.startActivity(with: date)
            try await builder.beginCollection(at: date)
            isRunning = true
        } catch {
            lastError = "Não deu para gravar no Saúde: \(error.localizedDescription)"
            session = nil
            builder = nil
        }
    }

    /// O app fechou no meio do treino (bateria, travou): o watchOS reabre o app
    /// e devolve a sessão que estava rodando.
    func recover() {
        store.recoverActiveWorkoutSession { session, error in
            Task { @MainActor in
                if let session {
                    self.attach(session: session, builder: session.associatedWorkoutBuilder())
                    self.isRunning = true
                } else if let error {
                    self.lastError = "Não deu para recuperar o treino: \(error.localizedDescription)"
                }
            }
        }
    }

    func pause() { session?.pause() }
    func resume() { session?.resume() }

    /// Um tiro terminou: marca o trecho no treino.
    func addSegment(from start: Date, to end: Date) {
        guard let builder, end > start else { return }
        let event = HKWorkoutEvent(type: .segment, dateInterval: DateInterval(start: start, end: end), metadata: nil)
        builder.addWorkoutEvents([event]) { _, _ in }
    }

    /// Fim do treino: para de gravar e salva no Saúde.
    /// Volta o treino salvo (nil se não estava gravando ou deu erro).
    @discardableResult
    func finish(at end: Date, recordId: String) async -> HKWorkout? {
        guard let session, let builder else { return nil }
        session.stopActivity(with: end)
        session.end()
        defer { reset() }
        do {
            try await builder.endCollection(at: end)
            try await builder.addMetadata([
                HKMetadataKeyExternalUUID: recordId,
                HKMetadataKeyWorkoutBrandName: "Prime Atleta",
                HKMetadataKeyIndoorWorkout: false,
            ])
            return try await builder.finishWorkout()
        } catch {
            lastError = "O treino não foi salvo no Saúde: \(error.localizedDescription)"
            return nil
        }
    }

    /// Descartar: para sem salvar nada no Saúde.
    func discard() {
        session?.end()
        builder?.discardWorkout()
        reset()
    }

    /// Apaga do Saúde um treino que o app salvou (o atleta descartou no fim).
    func delete(_ workout: HKWorkout) async {
        try? await store.delete(workout)
    }

    private func attach(session: HKWorkoutSession, builder: HKLiveWorkoutBuilder) {
        self.session = session
        self.builder = builder
        session.delegate = self
        builder.delegate = self
    }

    private func reset() {
        session = nil
        builder = nil
        isRunning = false
    }

    fileprivate func update(_ statistics: HKStatistics?) {
        guard let statistics else { return }
        switch statistics.quantityType {
        case HKQuantityType(.heartRate):
            let bpm = HKUnit.count().unitDivided(by: .minute())
            if let value = statistics.mostRecentQuantity()?.doubleValue(for: bpm) {
                heartRate = Int(value.rounded())
            }
        case HKQuantityType(.activeEnergyBurned):
            if let value = statistics.sumQuantity()?.doubleValue(for: .kilocalorie()) {
                activeKcal = Int(value.rounded())
            }
        default:
            break
        }
    }
}

extension WorkoutManager: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didChangeTo toState: HKWorkoutSessionState,
        from fromState: HKWorkoutSessionState,
        date: Date
    ) {}

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        Task { @MainActor in
            self.lastError = "O Watch parou de gravar o treino: \(error.localizedDescription)"
        }
    }
}

extension WorkoutManager: HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

    nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
        let stats = collectedTypes.compactMap { $0 as? HKQuantityType }.map { workoutBuilder.statistics(for: $0) }
        Task { @MainActor in
            for s in stats { self.update(s) }
        }
    }
}
