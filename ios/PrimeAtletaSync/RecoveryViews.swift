import SwiftUI

/// Recuperação ativa da semana: minutos de yoga, alongamento, mobilidade e
/// caminhada leve contra a meta que sobe com o desgaste (calculada no
/// servidor, lib/active-recovery.ts), a sugestão de hoje e o registro rápido.
/// O registro precisa de internet (não tem fila como a água).
struct RecoveryCard: View {
    @Environment(HomeStore.self) private var store
    let recovery: MobileSummary.ActiveRecovery

    @State private var kind = "mobilidade"
    @State private var added = 0

    private struct Kind: Identifiable {
        /// Como o servidor espera (lib/active-recovery.ts).
        let id: String
        let label: String
    }

    private static let kinds = [
        Kind(id: "mobilidade", label: "Mobilidade"),
        Kind(id: "alongamento", label: "Alongamento"),
        Kind(id: "yoga", label: "Yoga"),
        Kind(id: "respiracao", label: "Respiração"),
    ]

    private var kindLabel: String {
        Self.kinds.first(where: { $0.id == kind })?.label ?? "recuperação"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            CardTitle(text: "Recuperação ativa", systemImage: "leaf.fill")

            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text("\(Int(recovery.doneMin))")
                    .font(.system(size: 34, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(recovery.reached ? Color.success : Color.ink)
                Text("de \(Int(recovery.goalMin)) min na semana")
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
                Spacer()
                if recovery.reached {
                    Label("Meta batida", systemImage: "checkmark.seal.fill")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(Color.success)
                }
            }

            ProgressBar(progress: recovery.progress, color: recovery.reached ? .success : .recovery)

            if let reason = recovery.reason {
                Text("Meta maior: \(reason).")
                    .font(.caption)
                    .foregroundStyle(Color.inkMuted)
            }

            if let suggestion = recovery.suggestion {
                Label(suggestion.text, systemImage: suggestion.tone == "warn" ? "exclamationmark.triangle.fill" : "leaf")
                    .font(.footnote)
                    .foregroundStyle(suggestion.tone == "warn" ? Color.warn : suggestion.tone == "good" ? Color.success : Color.recovery)
                    .padding(10)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            if !recovery.todayItems.isEmpty {
                VStack(spacing: 6) {
                    ForEach(Array(recovery.todayItems.enumerated()), id: \.offset) { _, item in
                        HStack {
                            if item.source == "watch" {
                                Image(systemName: "applewatch")
                                    .foregroundStyle(Color.inkMuted)
                            }
                            Text(item.label)
                            Spacer()
                            Text("\(Int(item.min)) min")
                                .monospacedDigit()
                                .foregroundStyle(Color.inkMuted)
                            if let id = item.entryId {
                                Button {
                                    Task { await store.removeRecovery(id: id) }
                                } label: {
                                    Image(systemName: "xmark.circle.fill")
                                        .foregroundStyle(Color.inkMuted)
                                }
                                .buttonStyle(.plain)
                                .disabled(store.isSavingRecovery)
                                .accessibilityLabel("Apagar \(item.label) \(Int(item.min)) minutos")
                            }
                        }
                        .font(.subheadline)
                        .foregroundStyle(Color.ink)
                    }
                }
            }

            Picker("Tipo", selection: $kind) {
                ForEach(Self.kinds) { k in
                    Text(k.label).tag(k.id)
                }
            }
            .pickerStyle(.segmented)

            HStack(spacing: 10) {
                ForEach([10, 15, 20], id: \.self) { min in
                    Button {
                        Task {
                            if await store.addRecovery(min: min, kind: kind) { added += 1 }
                        }
                    } label: {
                        Text("+\(min) min")
                            .font(.subheadline.weight(.bold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .background(Color.recovery, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .foregroundStyle(Color.canvas)
                    }
                    .buttonStyle(.plain)
                    .disabled(store.isSavingRecovery)
                    .accessibilityLabel("Registrar \(min) minutos de \(kindLabel)")
                }
            }
            .sensoryFeedback(.success, trigger: added)

            Text("Fez sem o Watch? Registre aqui. O yoga do Watch entra sozinho.")
                .font(.caption)
                .foregroundStyle(Color.inkMuted)
        }
        .card()
    }
}
