import Foundation
import HealthKit

/// JSON enviado para /api/health/import. Segue o formato do Health Auto Export
/// (o mesmo que o servidor já entende em lib/services/apple-health.ts), então
/// o servidor não precisa de um leitor novo:
///   { "data": { "metrics": [{ "name", "units", "data": [...] }], "workouts": [...] } }
struct HealthPayload: Encodable {
    struct Body: Encodable {
        var metrics: [Metric]
        var workouts: [Workout]
    }

    struct Metric: Encodable {
        let name: String
        let units: String
        var data: [Point]
    }

    /// Um ponto de métrica. Campos vazios não vão no JSON.
    /// Leituras (VFC, FC de repouso...): `date`, `qty`, `source`.
    /// Trechos de sono: `startDate`, `endDate`, `value` (estágio), `qty` (horas), `source`.
    struct Point: Encodable {
        var date: String?
        var startDate: String?
        var endDate: String?
        var value: String?
        var qty: Double?
        var source: String?
    }

    struct Measure: Encodable {
        let qty: Double
        let units: String
    }

    struct HeartRateSummary: Encodable {
        let min: Measure?
        let avg: Measure?
        let max: Measure?
    }

    struct HeartRatePoint: Encodable {
        let date: String
        let avg: Double

        enum CodingKeys: String, CodingKey {
            case date
            case avg = "Avg"
        }
    }

    struct Workout: Encodable {
        let id: String
        let name: String
        let start: String
        let end: String
        /// Segundos.
        let duration: Double
        let activeEnergyBurned: Measure?
        let distance: Measure?
        let avgHeartRate: Measure?
        let maxHeartRate: Measure?
        let heartRate: HeartRateSummary?
        let heartRateData: [HeartRatePoint]
        let heartRateRecovery: [HeartRatePoint]
        let source: String?
    }

    var data: Body

    var isEmpty: Bool { data.metrics.allSatisfy { $0.data.isEmpty } && data.workouts.isEmpty }
}

/// Lê o Apple Health. Só leitura: o app nunca grava nada no Saúde.
final class HealthReader {
    static let shared = HealthReader()
    let store = HKHealthStore()

    static var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    /// Tudo o que o app pede para ler.
    static let readTypes: Set<HKObjectType> = [
        HKCategoryType(.sleepAnalysis),
        HKQuantityType(.heartRateVariabilitySDNN),
        HKQuantityType(.restingHeartRate),
        HKQuantityType(.vo2Max),
        HKQuantityType(.bodyMass),
        HKQuantityType(.dietaryWater),
        HKQuantityType(.heartRate),
        HKQuantityType(.activeEnergyBurned),
        HKQuantityType(.distanceWalkingRunning),
        HKQuantityType(.distanceCycling),
        HKQuantityType(.distanceSwimming),
        HKObjectType.workoutType(),
    ]

    /// Mostra a tela de permissões do Saúde (só aparece na primeira vez ou
    /// quando há um tipo novo para liberar).
    func requestAuthorization() async throws {
        try await store.requestAuthorization(toShare: [], read: Self.readTypes)
    }

    /// Monta o envio com tudo o que foi gravado entre `start` e `end`.
    func payload(from start: Date, to end: Date) async throws -> HealthPayload {
        let bpm = HKUnit.count().unitDivided(by: .minute())

        // Sono: começa 18 h antes para pegar a noite inteira do primeiro dia.
        let sleep = try await sleepPoints(from: start.addingTimeInterval(-18 * 3600), to: end)
        let hrv = try await quantityPoints(.heartRateVariabilitySDNN, unit: .secondUnit(with: .milli), from: start, to: end)
        let rhr = try await quantityPoints(.restingHeartRate, unit: bpm, from: start, to: end)
        let vo2 = try await quantityPoints(.vo2Max, unit: HKUnit(from: "ml/kg*min"), from: start, to: end)
        let weight = try await quantityPoints(.bodyMass, unit: .gramUnit(with: .kilo), from: start, to: end)
        let water = try await quantityPoints(.dietaryWater, unit: .literUnit(with: .milli), from: start, to: end)
        let workouts = try await workoutItems(from: start, to: end)

        return HealthPayload(data: HealthPayload.Body(
            metrics: [
                HealthPayload.Metric(name: "sleep_analysis", units: "hr", data: sleep),
                HealthPayload.Metric(name: "heart_rate_variability", units: "ms", data: hrv),
                HealthPayload.Metric(name: "resting_heart_rate", units: "count/min", data: rhr),
                HealthPayload.Metric(name: "vo2_max", units: "ml/(kg·min)", data: vo2),
                HealthPayload.Metric(name: "weight_body_mass", units: "kg", data: weight),
                HealthPayload.Metric(name: "dietary_water", units: "mL", data: water),
            ],
            workouts: workouts
        ))
    }

    // MARK: - Leituras

    private func predicate(_ start: Date, _ end: Date) -> NSPredicate {
        HKQuery.predicateForSamples(withStart: start, end: end, options: [])
    }

    private func quantityPoints(
        _ id: HKQuantityTypeIdentifier, unit: HKUnit, from start: Date, to end: Date
    ) async throws -> [HealthPayload.Point] {
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: HKQuantityType(id), predicate: predicate(start, end))],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        return try await descriptor.result(for: store).map { sample in
            HealthPayload.Point(
                date: DateText.format(sample.startDate),
                qty: sample.quantity.doubleValue(for: unit),
                source: sample.sourceRevision.source.name
            )
        }
    }

    private func sleepPoints(from start: Date, to end: Date) async throws -> [HealthPayload.Point] {
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.categorySample(type: HKCategoryType(.sleepAnalysis), predicate: predicate(start, end))],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        return try await descriptor.result(for: store).compactMap { sample in
            guard let stage = Self.sleepStage(sample.value) else { return nil }
            return HealthPayload.Point(
                startDate: DateText.format(sample.startDate),
                endDate: DateText.format(sample.endDate),
                value: stage,
                qty: sample.endDate.timeIntervalSince(sample.startDate) / 3600,
                source: sample.sourceRevision.source.name
            )
        }
    }

    /// Nome do estágio como o servidor espera (lib/services/apple-health.ts).
    private static func sleepStage(_ raw: Int) -> String? {
        guard let stage = HKCategoryValueSleepAnalysis(rawValue: raw) else { return nil }
        switch stage {
        case .inBed: return "in bed"
        case .awake: return "awake"
        case .asleepCore: return "core"
        case .asleepDeep: return "deep"
        case .asleepREM: return "rem"
        case .asleepUnspecified: return "asleep"
        default: return nil
        }
    }

    // MARK: - Treinos

    private func workoutItems(from start: Date, to end: Date) async throws -> [HealthPayload.Workout] {
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.workout(predicate(start, end))],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        let bpm = HKUnit.count().unitDivided(by: .minute())
        var items: [HealthPayload.Workout] = []

        for workout in try await descriptor.result(for: store) {
            let hr = workout.statistics(for: HKQuantityType(.heartRate))
            let kcal = workout.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?
                .doubleValue(for: .kilocalorie())
            let km = [HKQuantityType(.distanceWalkingRunning), HKQuantityType(.distanceCycling), HKQuantityType(.distanceSwimming)]
                .lazy
                .compactMap { workout.statistics(for: $0)?.sumQuantity()?.doubleValue(for: .meterUnit(with: .kilo)) }
                .first { $0 > 0 }
            func measure(_ q: HKQuantity?) -> HealthPayload.Measure? {
                q.map { HealthPayload.Measure(qty: $0.doubleValue(for: bpm), units: "count/min") }
            }

            // FC por minuto durante o treino e nos 2 minutos seguintes (recuperação).
            let series = try await heartRatePerMinute(from: workout.startDate, to: workout.endDate.addingTimeInterval(120))
            let during = series.filter { $0.0 <= workout.endDate }
            let after = try await heartRateSamples(from: workout.endDate.addingTimeInterval(-10), to: workout.endDate.addingTimeInterval(90))

            items.append(HealthPayload.Workout(
                id: workout.uuid.uuidString,
                name: Self.workoutName(workout.workoutActivityType),
                start: DateText.format(workout.startDate),
                end: DateText.format(workout.endDate),
                duration: workout.duration,
                activeEnergyBurned: kcal.map { HealthPayload.Measure(qty: $0, units: "kcal") },
                distance: km.map { HealthPayload.Measure(qty: $0, units: "km") },
                avgHeartRate: measure(hr?.averageQuantity()),
                maxHeartRate: measure(hr?.maximumQuantity()),
                heartRate: hr.map {
                    HealthPayload.HeartRateSummary(
                        min: measure($0.minimumQuantity()),
                        avg: measure($0.averageQuantity()),
                        max: measure($0.maximumQuantity())
                    )
                },
                heartRateData: during.map { HealthPayload.HeartRatePoint(date: DateText.format($0.0), avg: $0.1) },
                heartRateRecovery: after,
                source: workout.sourceRevision.source.name
            ))
        }
        return items
    }

    /// Leituras de FC uma a uma (para a recuperação da FC, que precisa de precisão).
    private func heartRateSamples(from start: Date, to end: Date) async throws -> [HealthPayload.HeartRatePoint] {
        let bpm = HKUnit.count().unitDivided(by: .minute())
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: HKQuantityType(.heartRate), predicate: predicate(start, end))],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        return try await descriptor.result(for: store).map {
            HealthPayload.HeartRatePoint(date: DateText.format($0.startDate), avg: $0.quantity.doubleValue(for: bpm))
        }
    }

    /// Média da FC em cada minuto (o Watch grava a cada poucos segundos no treino).
    private func heartRatePerMinute(from start: Date, to end: Date) async throws -> [(Date, Double)] {
        let bpm = HKUnit.count().unitDivided(by: .minute())
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: HKQuantityType(.heartRate), predicate: predicate(start, end))],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        var buckets: [Int: (sum: Double, count: Int)] = [:]
        for sample in try await descriptor.result(for: store) {
            let minute = Int(sample.startDate.timeIntervalSince(start) / 60)
            let current = buckets[minute] ?? (0, 0)
            buckets[minute] = (current.sum + sample.quantity.doubleValue(for: bpm), current.count + 1)
        }
        return buckets.keys.sorted().map { minute in
            let b = buckets[minute]!
            return (start.addingTimeInterval(Double(minute) * 60), (b.sum / Double(b.count)).rounded())
        }
    }

    /// Nome do treino. O servidor descobre o tipo pelo nome (futebol, força, corrida...).
    static func workoutName(_ type: HKWorkoutActivityType) -> String {
        switch type {
        case .soccer: return "Futebol"
        case .traditionalStrengthTraining: return "Treinamento de Força Tradicional"
        case .functionalStrengthTraining: return "Treinamento de Força Funcional"
        case .running: return "Corrida"
        case .walking: return "Caminhada"
        case .hiking: return "Trilha"
        case .cycling: return "Ciclismo"
        case .swimming: return "Natação"
        case .highIntensityIntervalTraining: return "HIIT"
        case .yoga: return "Ioga"
        case .pilates: return "Pilates"
        case .elliptical: return "Elíptico"
        case .rowing: return "Remo"
        case .coreTraining: return "Treino de Core"
        case .mixedCardio: return "Cardio Misto"
        case .flexibility: return "Flexibilidade"
        case .cooldown: return "Desaquecimento"
        case .crossTraining: return "Treino Cruzado"
        default: return "Treino"
        }
    }
}

/// Datas como o Health Auto Export escreve: "2026-12-11 23:10:00 -0300"
/// (hora local do iPhone + fuso). O servidor usa a hora local para decidir o dia.
enum DateText {
    private static let formatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian)
        f.dateFormat = "yyyy-MM-dd HH:mm:ss Z"
        return f
    }()

    /// O fuso é o do iPhone no momento em que o app abriu.
    static func format(_ date: Date) -> String {
        formatter.string(from: date)
    }
}
