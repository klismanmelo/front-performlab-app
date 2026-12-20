import SwiftUI

/// Fim do treino: o que foi feito, o RPE (na coroa digital) e salvar.
/// O treino já está salvo no Saúde; aqui ele vira o registro do Prime Atleta.
struct FinishView: View {
    @Environment(WatchIntervalTimer.self) private var timer
    @Environment(WorkoutManager.self) private var workout
    @State private var rpe = 7
    @State private var confirmDiscard = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                if let proto = timer.proto {
                    let work = timer.work
                    let rounds = proto.roundsCompleted(work)
                    Text(rounds == proto.rounds ? "Treino completo!" : "Treino encerrado")
                        .font(.headline)
                        .foregroundStyle(Color.brand)
                    Text("\(rounds)/\(proto.rounds) rounds · \(work.count) tiros · \(work.reduce(0) { $0 + $1.workSec }) s correndo")
                        .font(.footnote)
                    if workout.activeKcal > 0 {
                        Text("\(workout.activeKcal) kcal")
                            .font(.caption2)
                            .foregroundStyle(Color.inkMuted)
                    }
                }
                if let error = workout.lastError {
                    Text(error)
                        .font(.caption2)
                        .foregroundStyle(Color.warn)
                }

                Text("Esforço (RPE)")
                    .font(.caption2)
                    .foregroundStyle(Color.inkMuted)
                    .padding(.top, 4)
                Picker("RPE", selection: $rpe) {
                    ForEach(1...10, id: \.self) { value in
                        Text("\(value) · \(Self.rpeLabel(value))").tag(value)
                    }
                }
                .labelsHidden()
                .frame(height: 64)

                Button {
                    timer.save(rpe: rpe)
                } label: {
                    Label("Salvar", systemImage: "checkmark")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                }
                .tint(.brand)
                .foregroundStyle(Color.onBrand)
                .buttonStyle(.borderedProminent)

                Button("Descartar", role: .destructive) {
                    confirmDiscard = true
                }
                .font(.footnote)

                Text("Vai para o iPhone quando ele estiver perto, e de lá para o Prime Atleta.")
                    .font(.caption2)
                    .foregroundStyle(Color.inkMuted)
            }
        }
        .confirmationDialog("Descartar o treino?", isPresented: $confirmDiscard) {
            Button("Descartar", role: .destructive) { timer.discard() }
            Button("Voltar", role: .cancel) {}
        } message: {
            Text("Ele sai também do app Saúde.")
        }
    }

    static func rpeLabel(_ value: Int) -> String {
        switch value {
        case 1...2: return "muito leve"
        case 3...4: return "leve"
        case 5...6: return "moderado"
        case 7...8: return "forte"
        case 9: return "muito forte"
        default: return "máximo"
        }
    }
}
