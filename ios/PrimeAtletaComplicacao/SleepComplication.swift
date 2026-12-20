import HealthKit
import SwiftUI
import WidgetKit

/// Mostrador (complicação) do Prime Atleta: a última noite de sono no rosto
/// do relógio. Lê o Saúde do próprio Watch (o app do Watch pede o acesso; o
/// mostrador só lê). Tocar abre o app.
@main
struct PrimeAtletaComplicacao: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "sono", provider: SleepProvider()) { entry in
            SleepComplicationView(entry: entry)
                .containerBackground(.black, for: .widget)
        }
        .configurationDisplayName("Sono")
        .description("Quanto você dormiu na última noite.")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
    }
}

struct SleepEntry: TimelineEntry {
    let date: Date
    let night: SleepNight?
}

struct SleepProvider: TimelineProvider {
    private let store = HKHealthStore()

    func placeholder(in context: Context) -> SleepEntry {
        SleepEntry(date: Date(), night: Self.sample)
    }

    func getSnapshot(in context: Context, completion: @escaping (SleepEntry) -> Void) {
        if context.isPreview {
            completion(placeholder(in: context))
            return
        }
        Task { completion(SleepEntry(date: Date(), night: await load())) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SleepEntry>) -> Void) {
        Task {
            let entry = SleepEntry(date: Date(), night: await load())
            // De manhã a noite ainda está chegando no Saúde: atualiza mais vezes.
            let hour = Calendar.current.component(.hour, from: Date())
            let next = Date().addingTimeInterval((4...11).contains(hour) ? 30 * 60 : 2 * 3600)
            completion(Timeline(entries: [entry], policy: .after(next)))
        }
    }

    private func load() async -> SleepNight? {
        guard HKHealthStore.isHealthDataAvailable() else { return nil }
        return try? await SleepReader.lastNight(store: store)
    }

    static let sample = SleepNight(
        start: Date().addingTimeInterval(-8 * 3600), end: Date().addingTimeInterval(-30 * 60),
        asleepMin: 452, deepMin: 68, coreMin: 270, remMin: 114, awakeMin: 22,
        unspecifiedMin: 0, hrvMs: 62, lowestHR: 48
    )
}

private let brand = Color(red: 0xC6 / 255, green: 0xF1 / 255, blue: 0x35 / 255)
private let warn = Color(red: 0xF2 / 255, green: 0xA9 / 255, blue: 0x3B / 255)
private let bad = Color(red: 0xF0 / 255, green: 0x60 / 255, blue: 0x5A / 255)

private func toneColor(_ night: SleepNight?) -> Color {
    switch night?.tone {
    case .good: return brand
    case .warn: return warn
    case .bad: return bad
    case nil: return .gray
    }
}

struct SleepComplicationView: View {
    @Environment(\.widgetFamily) private var family
    let entry: SleepEntry

    /// Meta para o anel: 8 h.
    private var fraction: Double {
        guard let night = entry.night else { return 0 }
        return min(1, Double(night.asleepMin) / 480)
    }

    private var hoursText: String {
        guard let night = entry.night else { return "--" }
        return String(format: "%.1f", Double(night.asleepMin) / 60).replacingOccurrences(of: ".", with: ",")
    }

    var body: some View {
        switch family {
        case .accessoryCircular:
            Gauge(value: fraction) {
                Image(systemName: "bed.double.fill")
            } currentValueLabel: {
                Text(hoursText)
            }
            .gaugeStyle(.accessoryCircularCapacity)
            .tint(toneColor(entry.night))
            .widgetAccentable()

        case .accessoryCorner:
            Image(systemName: "bed.double.fill")
                .font(.title3)
                .widgetLabel {
                    Gauge(value: fraction) {
                        Text("Sono")
                    } currentValueLabel: {
                        Text(entry.night?.asleepLabel ?? "--")
                    }
                    .tint(toneColor(entry.night))
                }

        case .accessoryInline:
            Label(entry.night.map { "Sono \($0.asleepLabel)" } ?? "Sono --", systemImage: "bed.double.fill")

        default:
            VStack(alignment: .leading, spacing: 2) {
                Label("Sono", systemImage: "bed.double.fill")
                    .font(.caption2)
                    .foregroundStyle(toneColor(entry.night))
                    .widgetAccentable()
                if let night = entry.night {
                    Text(night.asleepLabel)
                        .font(.title3.bold())
                    Text("\(night.start.formatted(date: .omitted, time: .shortened))–\(night.end.formatted(date: .omitted, time: .shortened))\(night.hrvMs.map { " · VFC \($0)" } ?? "")")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                } else {
                    Text("Sem registro")
                        .font(.headline)
                    Text("Abra o Prime Atleta")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
