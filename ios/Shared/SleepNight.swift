import Foundation
import HealthKit

/// A última noite de sono, lida direto do Apple Health do aparelho.
///
/// Usada pelo app do Watch (tela Sono) e pelo mostrador (complicação). No
/// relógio o Saúde guarda a noite que o próprio Watch gravou, então funciona
/// sem internet e sem o iPhone por perto.
struct SleepNight: Codable, Hashable {
    /// Hora em que dormiu (primeiro trecho de sono) e em que acordou (último).
    let start: Date
    let end: Date
    /// Minutos dormindo (soma dos estágios, sem contar acordado).
    let asleepMin: Int
    let deepMin: Int
    let coreMin: Int
    let remMin: Int
    let awakeMin: Int
    /// Só "dormindo", sem estágios (iPhone ou relógio antigo).
    let unspecifiedMin: Int
    /// VFC média da noite (ms) e FC mais baixa, quando o Watch mediu.
    let hrvMs: Int?
    let lowestHR: Int?

    var hasStages: Bool { deepMin + coreMin + remMin > 0 }

    /// "7h32"
    static func label(minutes: Int) -> String {
        let h = minutes / 60, m = minutes % 60
        if h == 0 { return "\(m) min" }
        return m == 0 ? "\(h)h" : String(format: "%dh%02d", h, m)
    }

    var asleepLabel: String { Self.label(minutes: asleepMin) }

    /// Tom do total: 7 h ou mais é bom, 6 a 7 h é atenção, menos de 6 h é ruim.
    enum Tone { case good, warn, bad }
    var tone: Tone {
        switch asleepMin {
        case 420...: return .good
        case 360..<420: return .warn
        default: return .bad
        }
    }
}

enum SleepReader {
    /// O que o Watch lê do Saúde para a tela Sono.
    static let readTypes: Set<HKObjectType> = [
        HKCategoryType(.sleepAnalysis),
        HKQuantityType(.heartRateVariabilitySDNN),
        HKQuantityType(.heartRate),
    ]

    /// Noite mais recente: sono que terminou entre o meio-dia de ontem e agora.
    /// Volta nil quando não há registro (Watch fora do pulso, sono não ativado).
    static func lastNight(store: HKHealthStore, now: Date = Date()) async throws -> SleepNight? {
        let calendar = Calendar.current
        let noonToday = calendar.date(bySettingHour: 12, minute: 0, second: 0, of: now) ?? now
        let windowStart = calendar.date(byAdding: .day, value: -1, to: noonToday) ?? now.addingTimeInterval(-24 * 3600)
        // Começa 12 h antes para pegar a noite inteira de quem dormiu cedo.
        let predicate = HKQuery.predicateForSamples(withStart: windowStart.addingTimeInterval(-12 * 3600), end: now)
        let descriptor = HKSampleQueryDescriptor(
            predicates: [.categorySample(type: HKCategoryType(.sleepAnalysis), predicate: predicate)],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        let samples = try await descriptor.result(for: store).filter { $0.endDate > windowStart }
        guard var night = summarize(samples) else { return nil }

        // try? deixa Double? (sem medida ou erro: nil).
        let hrv = try? await average(.heartRateVariabilitySDNN, unit: .secondUnit(with: .milli), from: night.start, to: night.end, store: store)
        let low = try? await minimum(.heartRate, unit: HKUnit.count().unitDivided(by: .minute()), from: night.start, to: night.end, store: store)
        night = SleepNight(
            start: night.start, end: night.end, asleepMin: night.asleepMin,
            deepMin: night.deepMin, coreMin: night.coreMin, remMin: night.remMin,
            awakeMin: night.awakeMin, unspecifiedMin: night.unspecifiedMin,
            hrvMs: hrv.map { Int($0.rounded()) },
            lowestHR: low.map { Int($0.rounded()) }
        )
        return night
    }

    /// Junta os trechos da noite. Vários aparelhos gravam a mesma noite (o
    /// iPhone grava "na cama", o Watch grava os estágios), então os trechos
    /// de cada tipo são unidos antes de somar, para não contar duas vezes.
    /// Se há estágios, o "dormindo" sem estágio é ignorado.
    static func summarize(_ samples: [HKCategorySample]) -> SleepNight? {
        typealias V = HKCategoryValueSleepAnalysis
        func intervals(_ values: Set<Int>) -> [DateInterval] {
            samples
                .filter { values.contains($0.value) }
                .map { DateInterval(start: $0.startDate, end: max($0.startDate, $0.endDate)) }
        }
        let deep = intervals([V.asleepDeep.rawValue])
        let core = intervals([V.asleepCore.rawValue])
        let rem = intervals([V.asleepREM.rawValue])
        let unspecified = intervals([V.asleepUnspecified.rawValue])
        let awake = intervals([V.awake.rawValue])

        let staged = deep + core + rem
        let asleep = staged.isEmpty ? unspecified : staged
        let merged = merge(asleep)
        guard let first = merged.first, let last = merged.last else { return nil }
        let asleepMin = minutes(merged)
        guard asleepMin >= 30 else { return nil }

        return SleepNight(
            start: first.start,
            end: last.end,
            asleepMin: asleepMin,
            deepMin: minutes(merge(deep)),
            coreMin: minutes(merge(core)),
            remMin: minutes(merge(rem)),
            awakeMin: minutes(merge(awake.filter { $0.start >= first.start && $0.end <= last.end })),
            unspecifiedMin: staged.isEmpty ? asleepMin : 0,
            hrvMs: nil,
            lowestHR: nil
        )
    }

    static func merge(_ list: [DateInterval]) -> [DateInterval] {
        var out: [DateInterval] = []
        for i in list.sorted(by: { $0.start < $1.start }) {
            if let lastOut = out.last, i.start <= lastOut.end {
                out[out.count - 1] = DateInterval(start: lastOut.start, end: max(lastOut.end, i.end))
            } else {
                out.append(i)
            }
        }
        return out
    }

    private static func minutes(_ list: [DateInterval]) -> Int {
        Int((list.reduce(0) { $0 + $1.duration } / 60).rounded())
    }

    private static func average(_ id: HKQuantityTypeIdentifier, unit: HKUnit, from: Date, to: Date, store: HKHealthStore) async throws -> Double? {
        try await statistic(id, options: .discreteAverage, from: from, to: to, store: store)?
            .averageQuantity()?.doubleValue(for: unit)
    }

    private static func minimum(_ id: HKQuantityTypeIdentifier, unit: HKUnit, from: Date, to: Date, store: HKHealthStore) async throws -> Double? {
        try await statistic(id, options: .discreteMin, from: from, to: to, store: store)?
            .minimumQuantity()?.doubleValue(for: unit)
    }

    private static func statistic(_ id: HKQuantityTypeIdentifier, options: HKStatisticsOptions, from: Date, to: Date, store: HKHealthStore) async throws -> HKStatistics? {
        let predicate = HKQuery.predicateForSamples(withStart: from, end: to)
        let descriptor = HKStatisticsQueryDescriptor(
            predicate: .quantitySample(type: HKQuantityType(id), predicate: predicate),
            options: options
        )
        return try await descriptor.result(for: store)
    }
}
