import SwiftUI

/// A última noite: total, horários, estágios, VFC e FC mais baixa.
struct SleepView: View {
    @Environment(SleepStore.self) private var store

    var body: some View {
        ScrollView {
            if let night = store.night {
                VStack(alignment: .leading, spacing: 10) {
                    Text(night.asleepLabel)
                        .font(.system(size: 38, weight: .bold, design: .rounded))
                        .foregroundStyle(Color.tone(night.tone))
                    Text("\(night.start.formatted(date: .omitted, time: .shortened)) – \(night.end.formatted(date: .omitted, time: .shortened))")
                        .font(.footnote)
                        .foregroundStyle(Color.inkMuted)

                    if night.hasStages {
                        StageBar(night: night)
                        StageRow(name: "Profundo", minutes: night.deepMin, color: .sleepDeep)
                        StageRow(name: "Essencial", minutes: night.coreMin, color: .sleepCore)
                        StageRow(name: "REM", minutes: night.remMin, color: .sleepREM)
                        StageRow(name: "Acordado", minutes: night.awakeMin, color: .sleepAwake)
                    }

                    if night.hrvMs != nil || night.lowestHR != nil {
                        HStack {
                            if let hrv = night.hrvMs {
                                Metric(title: "VFC", value: "\(hrv) ms")
                            }
                            Spacer()
                            if let hr = night.lowestHR {
                                Metric(title: "FC mín.", value: "\(hr) bpm")
                            }
                        }
                        .padding(.top, 4)
                    }

                    Text("Prontidão e veredito do dia ficam no iPhone e no site.")
                        .font(.caption2)
                        .foregroundStyle(Color.inkMuted)
                        .padding(.top, 4)
                }
            } else if store.loaded {
                VStack(alignment: .leading, spacing: 8) {
                    Image(systemName: "bed.double")
                        .font(.title2)
                        .foregroundStyle(Color.inkMuted)
                    Text("Sem noite registrada")
                        .font(.headline)
                    Text("Durma com o Watch e ative o Sono em Saúde › Sono. Se o app pediu acesso ao Saúde, libere o sono em Ajustes › Saúde › Prime Atleta.")
                        .font(.caption2)
                        .foregroundStyle(Color.inkMuted)
                }
            } else {
                ProgressView()
            }
        }
        .navigationTitle("Sono")
        .task { await store.refresh() }
    }
}

private struct StageBar: View {
    let night: SleepNight

    var body: some View {
        let parts: [(Int, Color)] = [
            (night.deepMin, .sleepDeep), (night.coreMin, .sleepCore),
            (night.remMin, .sleepREM), (night.awakeMin, .sleepAwake),
        ]
        let total = max(1, parts.reduce(0) { $0 + $1.0 })
        GeometryReader { geo in
            HStack(spacing: 2) {
                ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
                    if part.0 > 0 {
                        RoundedRectangle(cornerRadius: 3)
                            .fill(part.1)
                            .frame(width: max(3, (geo.size.width - 6) * CGFloat(part.0) / CGFloat(total)))
                    }
                }
            }
        }
        .frame(height: 10)
    }
}

private struct StageRow: View {
    let name: String
    let minutes: Int
    let color: Color

    var body: some View {
        HStack {
            Circle().fill(color).frame(width: 8, height: 8)
            Text(name).font(.footnote)
            Spacer()
            Text(SleepNight.label(minutes: minutes))
                .font(.footnote.monospacedDigit())
                .foregroundStyle(Color.inkMuted)
        }
    }
}

private struct Metric: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(title).font(.caption2).foregroundStyle(Color.inkMuted)
            Text(value).font(.footnote.bold())
        }
    }
}
