import SwiftUI

/// Começo do app: com treino em andamento, o timer; senão, a lista.
struct WatchRootView: View {
    @Environment(WatchIntervalTimer.self) private var timer

    var body: some View {
        if timer.isFinished {
            FinishView()
        } else if timer.isActive {
            RunView()
        } else {
            WatchHomeView()
        }
    }
}

/// Lista: noite de sono, treinos para fazer e os últimos feitos.
struct WatchHomeView: View {
    @Environment(SleepStore.self) private var sleep
    @Environment(PhoneLink.self) private var link

    var body: some View {
        NavigationStack {
            List {
                Section {
                    NavigationLink {
                        SleepView()
                    } label: {
                        SleepRow(night: sleep.night, loaded: sleep.loaded)
                    }
                }

                Section("Treinos") {
                    ForEach(IntervalProtocol.all) { p in
                        NavigationLink {
                            ProtocolView(proto: p)
                        } label: {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(p.name)
                                    .font(.headline)
                                Text("\(p.rounds) rounds · \(p.blocksLabel)")
                                    .font(.caption2)
                                    .foregroundStyle(Color.inkMuted)
                            }
                            .padding(.vertical, 2)
                        }
                    }
                }

                if !link.history.isEmpty {
                    Section("Feitos no Watch") {
                        ForEach(link.history) { entry in
                            HistoryRow(entry: entry)
                        }
                    }
                }
            }
            .navigationTitle("Prime Atleta")
        }
        .tint(.brand)
    }
}

private struct SleepRow: View {
    let night: SleepNight?
    let loaded: Bool

    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: "bed.double.fill")
                .font(.title3)
                .foregroundStyle(night.map { Color.tone($0.tone) } ?? Color.inkMuted)
            VStack(alignment: .leading, spacing: 2) {
                Text("Sono")
                    .font(.caption2)
                    .foregroundStyle(Color.inkMuted)
                if let night {
                    Text(night.asleepLabel)
                        .font(.title3.bold())
                } else {
                    Text(loaded ? "Sem registro" : "Carregando…")
                        .font(.headline)
                        .foregroundStyle(Color.inkMuted)
                }
            }
        }
        .padding(.vertical, 4)
    }
}

private struct HistoryRow: View {
    let entry: PhoneLink.Entry

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(entry.record.startedAt, format: .dateTime.day().month(.abbreviated).hour().minute())
                .font(.caption2)
                .foregroundStyle(Color.inkMuted)
            Text("\(entry.record.rounds)/\(entry.record.roundsPlanned) rounds · \(entry.record.durationMin) min")
                .font(.footnote)
            Label(
                entry.deliveredAt == nil ? "Esperando o iPhone" : "No iPhone",
                systemImage: entry.deliveredAt == nil ? "icloud.slash" : "checkmark.circle"
            )
            .font(.caption2)
            .foregroundStyle(entry.deliveredAt == nil ? Color.warn : Color.brand)
        }
    }
}

/// Antes de começar: o que é o treino e o botão.
struct ProtocolView: View {
    @Environment(WatchIntervalTimer.self) private var timer
    let proto: IntervalProtocol

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                Text(proto.name)
                    .font(.headline)
                ForEach(Array(proto.blocks.enumerated()), id: \.offset) { _, b in
                    HStack {
                        Label(IntervalProtocol.secondsLabel(b.workSec), systemImage: "figure.run")
                            .foregroundStyle(Color.brand)
                        Spacer()
                        Label(IntervalProtocol.secondsLabel(b.restSec), systemImage: "pause.fill")
                            .foregroundStyle(Color.rest)
                    }
                    .font(.footnote.weight(.semibold))
                }
                Text("\(proto.rounds) rounds · cerca de \(Int((proto.totalSec / 60).rounded())) min. \(proto.prepSec) s para chegar no cone.")
                    .font(.caption2)
                    .foregroundStyle(Color.inkMuted)
                Text(proto.drill)
                    .font(.caption2)
                    .foregroundStyle(Color.inkMuted)

                Button {
                    timer.start(proto)
                } label: {
                    Label("Começar", systemImage: "play.fill")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                }
                .tint(.brand)
                .foregroundStyle(Color.onBrand)
                .buttonStyle(.borderedProminent)
                .padding(.top, 4)
            }
        }
        .navigationTitle("Intervalado")
    }
}
