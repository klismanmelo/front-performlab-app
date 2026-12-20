import SwiftUI
import WatchKit

/// Timer em andamento. Arraste para o lado para os controles (pausar, pular
/// descanso, encerrar), como no app Treino da Apple.
struct RunView: View {
    @State private var page = 1

    var body: some View {
        TabView(selection: $page) {
            ControlsPage(page: $page).tag(0)
            TimerPage().tag(1)
        }
        .tabViewStyle(.page(indexDisplayMode: .automatic))
    }
}

private struct TimerPage: View {
    @Environment(WatchIntervalTimer.self) private var timer
    @Environment(WorkoutManager.self) private var workout
    @Environment(\.isLuminanceReduced) private var dimmed

    var body: some View {
        // Tela sempre ligada (pulso abaixado): atualiza menos, com o mesmo cálculo.
        TimelineView(.periodic(from: .now, by: dimmed ? 1 : 0.25)) { context in
            if let proto = timer.proto, let state = timer.state(at: context.date) {
                content(proto: proto, state: state, date: context.date)
            }
        }
    }

    @ViewBuilder
    private func content(proto: IntervalProtocol, state: IntervalProtocol.PhaseState, date: Date) -> some View {
        let color = Self.color(state.phase.kind)
        let progress = state.phase.duration > 0 ? 1 - state.remaining / state.phase.duration : 1
        VStack(spacing: 4) {
            HStack {
                Text(Self.title(state.phase.kind))
                    .font(.headline)
                    .foregroundStyle(color)
                Spacer()
                if state.phase.round > 0 {
                    Text("R \(state.phase.round)/\(proto.rounds)")
                        .font(.footnote.monospacedDigit())
                        .foregroundStyle(Color.inkMuted)
                }
            }

            ZStack {
                Circle()
                    .stroke(color.opacity(0.25), lineWidth: 8)
                Circle()
                    .trim(from: 0, to: progress)
                    .stroke(color, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                VStack(spacing: 0) {
                    Text(Self.clock(state.remaining))
                        .font(.system(size: 44, weight: .bold, design: .rounded).monospacedDigit())
                        .foregroundStyle(dimmed ? color.opacity(0.8) : .white)
                    if timer.isPaused {
                        Text("Pausado")
                            .font(.caption2.bold())
                            .foregroundStyle(Color.warn)
                    } else {
                        Text(nextLabel(proto: proto, state: state))
                            .font(.caption2)
                            .foregroundStyle(Color.inkMuted)
                    }
                }
            }
            .padding(.horizontal, 6)

            HStack {
                Label(workout.heartRate.map { "\($0)" } ?? "--", systemImage: "heart.fill")
                    .foregroundStyle(Color.bad)
                Spacer()
                Text("\(workout.activeKcal) kcal")
                    .foregroundStyle(Color.inkMuted)
            }
            .font(.footnote.monospacedDigit())
        }
        .padding(.horizontal, 4)
    }

    private func nextLabel(proto: IntervalProtocol, state: IntervalProtocol.PhaseState) -> String {
        let timeline = proto.timeline
        let nextIndex = state.index + 1
        guard nextIndex < timeline.count else { return "último tiro" }
        let next = timeline[nextIndex]
        let sec = IntervalProtocol.secondsLabel(Int(next.duration))
        return next.kind == .work ? "depois: corre \(sec)" : "depois: descansa \(sec)"
    }

    static func title(_ kind: IntervalProtocol.Phase.Kind) -> String {
        switch kind {
        case .prep: return "Prepare-se"
        case .work: return "Corre!"
        case .rest: return "Descansa"
        }
    }

    static func color(_ kind: IntervalProtocol.Phase.Kind) -> Color {
        switch kind {
        case .prep: return .warn
        case .work: return .brand
        case .rest: return .rest
        }
    }

    /// "0:09", "1:45"
    static func clock(_ remaining: Double) -> String {
        let s = max(0, Int(remaining.rounded(.up)))
        return String(format: "%d:%02d", s / 60, s % 60)
    }
}

private struct ControlsPage: View {
    @Environment(WatchIntervalTimer.self) private var timer
    @Binding var page: Int
    @State private var confirmEnd = false

    var body: some View {
        let inWork = timer.state(at: timer.now)?.phase.kind == .work
        VStack(spacing: 8) {
            HStack(spacing: 8) {
                ControlButton(
                    title: timer.isPaused ? "Continuar" : "Pausar",
                    systemImage: timer.isPaused ? "play.fill" : "pause.fill",
                    color: .warn
                ) {
                    timer.togglePause()
                    page = 1
                }
                ControlButton(title: "Pular", systemImage: "forward.end.fill", color: .rest) {
                    timer.skipRest()
                    page = 1
                }
                .disabled(inWork || timer.isPaused)
                .opacity(inWork || timer.isPaused ? 0.4 : 1)
            }
            ControlButton(title: "Encerrar", systemImage: "xmark", color: .bad) {
                confirmEnd = true
            }
        }
        .padding(.horizontal, 4)
        .confirmationDialog("Encerrar o treino?", isPresented: $confirmEnd) {
            Button("Encerrar e salvar", role: .destructive) { timer.finish() }
            Button("Continuar treinando", role: .cancel) {}
        } message: {
            Text("Vale o que você já fez.")
        }
    }
}

private struct ControlButton: View {
    let title: String
    let systemImage: String
    let color: Color
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 4) {
                Image(systemName: systemImage)
                    .font(.title3)
                Text(title)
                    .font(.caption2)
            }
            .frame(maxWidth: .infinity, minHeight: 56)
        }
        .tint(color)
        .buttonStyle(.bordered)
    }
}
