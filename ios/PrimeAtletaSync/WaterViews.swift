import SwiftUI

/// Água de hoje: progresso, botões de um toque e o que está esperando
/// internet. Funciona sem internet: o copo entra na conta na hora e vai para o
/// servidor depois (WaterQueue).
struct WaterCard: View {
    @Environment(HomeStore.self) private var store
    @State private var showSheet = false
    @State private var added = 0

    var body: some View {
        let water = store.water
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                CardTitle(text: "Água de hoje", systemImage: "drop.fill")
                Spacer()
                Button("Detalhes") { showSheet = true }
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Color.brand)
                StickerShareButton { sticker(water) }
                    .padding(.trailing, -6)
            }

            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(Liters.text(water.totalMl))
                    .font(.system(size: 34, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(water.reached ? Color.brand : Color.ink)
                Text("de \(Liters.text(water.goalMl)) L")
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
                Spacer()
                if water.reached {
                    Label("Meta batida", systemImage: "checkmark.seal.fill")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(Color.brand)
                }
            }

            ProgressBar(progress: water.progress, color: water.reached ? .brand : .water)

            if let reason = water.reason {
                Text("Meta maior hoje: \(reason).")
                    .font(.caption)
                    .foregroundStyle(Color.inkMuted)
            }

            HStack(spacing: 10) {
                ForEach([250, 500, 750], id: \.self) { ml in
                    Button {
                        store.addWater(ml)
                        added += 1
                    } label: {
                        Text("+\(ml) mL")
                            .font(.subheadline.weight(.bold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .background(Color.brand, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .foregroundStyle(Color.onBrand)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Registrar \(ml) mililitros")
                }
            }
            .sensoryFeedback(.success, trigger: added)

            if let last = water.items.first {
                HStack {
                    Text("Último: \(Int(last.ml)) mL às \(last.at.formatted(date: .omitted, time: .shortened))")
                    Spacer()
                    Button("Desfazer") { store.undo(last) }
                        .foregroundStyle(Color.brand)
                }
                .font(.caption)
                .foregroundStyle(Color.inkMuted)
            }

            if water.pendingCount > 0 {
                Label(
                    water.pendingCount == 1
                        ? "1 registro esperando internet para ir ao Prime Atleta"
                        : "\(water.pendingCount) registros esperando internet para ir ao Prime Atleta",
                    systemImage: "icloud.and.arrow.up"
                )
                .font(.caption)
                .foregroundStyle(Color.warn)
            }
        }
        .card()
        .sheet(isPresented: $showSheet) {
            WaterSheet()
                .presentationDetents([.medium, .large])
                .presentationBackground(Color.canvas)
        }
    }
}

extension WaterCard {
    /// Adesivo com o total de agora (os copos ainda sem internet já contam).
    fileprivate func sticker(_ water: WaterToday) -> ShareSticker {
        let server = store.summary?.water
        let sameDay = server?.date == AthleteDay.key()
        return .water(.init(
            totalMl: water.totalMl,
            goalMl: water.goalMl,
            apparentC: sameDay ? server?.apparentC : nil,
            reason: water.reason,
            dateLabel: (sameDay ? server?.shareDate : nil) ?? Date().formatted(.dateTime.day(.twoDigits).month(.twoDigits))
        ))
    }
}

/// Lista dos copos de hoje, outros tamanhos e apagar um registro.
private struct WaterSheet: View {
    @Environment(HomeStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var added = 0

    private let sizes = [150, 200, 300, 350, 400, 1000]

    var body: some View {
        let water = store.water
        NavigationStack {
            List {
                Section("Outros tamanhos") {
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3), spacing: 8) {
                        ForEach(sizes, id: \.self) { ml in
                            Button {
                                store.addWater(ml)
                                added += 1
                            } label: {
                                Text(ml >= 1000 ? "+\(Liters.text(Double(ml))) L" : "+\(ml) mL")
                                    .font(.subheadline.weight(.semibold))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 10)
                                    .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                                    .foregroundStyle(Color.ink)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.vertical, 4)
                    .sensoryFeedback(.success, trigger: added)
                }
                .listRowBackground(Color.card)

                Section {
                    if water.items.isEmpty {
                        Text("Nenhum registro hoje.")
                            .foregroundStyle(Color.inkMuted)
                    }
                    ForEach(water.items) { item in
                        HStack {
                            Image(systemName: item.pending ? "icloud.and.arrow.up" : "drop.fill")
                                .foregroundStyle(item.pending ? Color.warn : Color.water)
                            Text("\(Int(item.ml)) mL")
                                .foregroundStyle(Color.ink)
                            Spacer()
                            Text(item.at.formatted(date: .omitted, time: .shortened))
                                .foregroundStyle(Color.inkMuted)
                        }
                        .swipeActions {
                            Button("Apagar", role: .destructive) { store.undo(item) }
                        }
                    }
                } header: {
                    Text("Registros de hoje")
                } footer: {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Deslize para a esquerda para apagar. A nuvem marca o que ainda não foi enviado: vai sozinho quando a internet voltar.")
                        if let health = water.healthMl, health > 0 {
                            Text("O app Saúde tem \(Liters.text(health)) L hoje. O total é o maior entre o Saúde e os registros daqui, nunca a soma, para não contar o mesmo copo duas vezes.")
                        }
                        if let alert = water.alert {
                            Text(alert)
                        }
                    }
                }
                .listRowBackground(Color.card)
            }
            .canvasBackground()
            .navigationTitle("Água de hoje")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("OK") { dismiss() }
                }
            }
        }
    }
}

private struct ProgressBar: View {
    let progress: Double
    let color: Color

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(Color.cardRaised)
                Capsule()
                    .fill(color)
                    .frame(width: max(geo.size.width * progress, progress > 0 ? 10 : 0))
                    .animation(.spring(duration: 0.4), value: progress)
            }
        }
        .frame(height: 10)
        .accessibilityElement()
        .accessibilityLabel("\(Int(progress * 100))% da meta")
    }
}

/// "1,2" (litros com uma casa, como no site).
enum Liters {
    static func text(_ ml: Double) -> String {
        (ml / 1000).formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "pt_BR")))
    }
}
