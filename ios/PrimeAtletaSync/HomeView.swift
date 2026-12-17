import Charts
import SwiftUI

/// Tela Hoje: o resumo do Painel para consulta rápida, mais a água.
/// Tudo o que é número vem calculado do servidor (o mesmo do site).
struct HomeView: View {
    @Environment(HomeStore.self) private var store

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    header
                    StatusBanner()
                    if let summary = store.summary {
                        ReadinessCard(readiness: summary.readiness)
                        if let game = summary.game {
                            GameCard(game: game)
                        }
                        WaterCard()
                        LoadCard(load: summary.load)
                        VitalsRow(sleep: summary.sleep, vitals: summary.vitals)
                        RecentCard(recent: summary.recent)
                        siteLink
                    } else {
                        WaterCard()
                        EmptySummary()
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 24)
            }
            .background(Color.canvas.ignoresSafeArea())
            .refreshable { await store.refresh() }
            .toolbar(.hidden, for: .navigationBar)
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 10) {
            Wordmark(height: 34)
                .padding(.top, 8)
            if let summary = store.summary {
                VStack(alignment: .leading, spacing: 2) {
                    Text(greeting(summary))
                        .font(.title2.bold())
                        .foregroundStyle(Color.ink)
                    Text(summary.date == AthleteDay.key() ? summary.dateLabel : "Dados de \(summary.dateLabel.lowercased())")
                        .font(.subheadline)
                        .foregroundStyle(Color.inkMuted)
                }
            }
        }
    }

    /// A saudação do servidor tem a hora em que foi baixada; aqui vale a de agora.
    private func greeting(_ summary: MobileSummary) -> String {
        let name = summary.greeting.split(separator: ",").dropFirst().joined(separator: ",").trimmingCharacters(in: .whitespaces)
        let hour = Calendar.current.component(.hour, from: Date())
        let hello = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"
        return name.isEmpty ? hello : "\(hello), \(name)"
    }

    @ViewBuilder
    private var siteLink: some View {
        if let url = Settings.serverURL {
            Link(destination: url) {
                Label("Abrir o Prime Atleta completo", systemImage: "safari")
                    .font(.subheadline.weight(.semibold))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
            }
            .foregroundStyle(Color.brand)
        }
    }
}

// MARK: - Estado da conexão

/// "Sem internet: mostrando os dados das 14:32" ou o erro da última atualização.
private struct StatusBanner: View {
    @Environment(HomeStore.self) private var store

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let notice = store.notice {
                banner(notice, icon: "exclamationmark.triangle.fill", color: .warn) { store.notice = nil }
            }
            if !store.isOnline || store.loadError != nil {
                banner(offlineText, icon: store.isOnline ? "exclamationmark.icloud" : "wifi.slash", color: .inkMuted, close: nil)
            } else if store.isLoading && store.summary != nil {
                HStack(spacing: 8) {
                    ProgressView().controlSize(.small)
                    Text("Atualizando…")
                }
                .font(.footnote)
                .foregroundStyle(Color.inkMuted)
            }
        }
    }

    private var offlineText: String {
        let reason = store.isOnline ? (store.loadError ?? "Não deu para atualizar.") : "Sem internet."
        guard let at = store.fetchedAt else { return reason }
        let when = at.formatted(Date.RelativeFormatStyle(presentation: .named, unitsStyle: .wide))
        return "\(reason) Mostrando os dados de \(when)."
    }

    private func banner(_ text: String, icon: String, color: Color, close: (() -> Void)?) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: icon).foregroundStyle(color)
            Text(text)
                .font(.footnote)
                .foregroundStyle(Color.ink)
                .frame(maxWidth: .infinity, alignment: .leading)
            if let close {
                Button(action: close) { Image(systemName: "xmark") }
                    .font(.footnote)
                    .foregroundStyle(Color.inkMuted)
            }
        }
        .padding(12)
        .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}

private struct EmptySummary: View {
    @Environment(HomeStore.self) private var store

    var body: some View {
        VStack(spacing: 12) {
            if store.isLoading {
                ProgressView()
                Text("Buscando seus números…").foregroundStyle(Color.inkMuted)
            } else {
                Image(systemName: "chart.bar.xaxis")
                    .font(.largeTitle)
                    .foregroundStyle(Color.inkMuted)
                Text("Prontidão, carga e treinos aparecem aqui assim que o app falar com o servidor.")
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.inkMuted)
                Button("Tentar de novo") { Task { await store.refresh() } }
                    .buttonStyle(.borderedProminent)
                    .foregroundStyle(Color.onBrand)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 24)
        .card()
    }
}

// MARK: - Prontidão

private struct ReadinessCard: View {
    let readiness: MobileSummary.Readiness

    private var color: Color { .tone(readiness.tone) }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                CardTitle(text: "Prontidão de hoje", systemImage: "bolt.heart.fill")
                Spacer()
                if readiness.score != nil {
                    Text(confidenceLabel)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(Color.inkMuted)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Color.cardRaised, in: Capsule())
                }
            }

            HStack(alignment: .center, spacing: 16) {
                ScoreRing(score: readiness.score, color: color)
                VStack(alignment: .leading, spacing: 4) {
                    Text(readiness.headline)
                        .font(.title3.bold())
                        .foregroundStyle(readiness.level == nil ? Color.ink : color)
                    if let tip = readiness.tip {
                        Text(tip)
                            .font(.subheadline)
                            .foregroundStyle(Color.inkMuted)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
            }

            if !readiness.reasons.isEmpty || !readiness.alerts.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(Array((readiness.reasons + readiness.alerts).prefix(3).enumerated()), id: \.offset) { _, text in
                        Bullet(text: text, color: color)
                    }
                }
            }

            if !readiness.details.isEmpty {
                Text(readiness.details.joined(separator: " · "))
                    .font(.caption)
                    .foregroundStyle(Color.inkMuted)
            }

            if readiness.needsCheckIn {
                Label("Faça o check-in de hoje no site (dor e disposição) para fechar a nota.", systemImage: "checklist")
                    .font(.caption)
                    .foregroundStyle(Color.ink)
            }
        }
        .card()
    }

    private var confidenceLabel: String {
        switch readiness.confidence {
        case "high": return "Confiança alta"
        case "medium": return "Confiança média"
        default: return "Confiança baixa"
        }
    }
}

private struct ScoreRing: View {
    let score: Double?
    let color: Color

    var body: some View {
        ZStack {
            Circle().stroke(Color.cardRaised, lineWidth: 9)
            Circle()
                .trim(from: 0, to: (score ?? 0) / 100)
                .stroke(color, style: StrokeStyle(lineWidth: 9, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text(score.map { String(Int($0.rounded())) } ?? "—")
                    .font(.system(size: 28, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(Color.ink)
                Text("de 100")
                    .font(.caption2)
                    .foregroundStyle(Color.inkMuted)
            }
        }
        .frame(width: 86, height: 86)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(score.map { "Prontidão \(Int($0.rounded())) de 100" } ?? "Prontidão sem nota")
    }
}

private struct Bullet: View {
    let text: String
    var color: Color = .brand

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Circle().fill(color).frame(width: 6, height: 6)
            Text(text)
                .font(.subheadline)
                .foregroundStyle(Color.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

// MARK: - Jogo

private struct GameCard: View {
    let game: MobileSummary.Game

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                CardTitle(text: game.registered ? "Pós-jogo" : "Dia de jogo", systemImage: "soccerball")
                Spacer()
                Text(game.kickoffLabel)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Color.football)
            }
            Text(game.title)
                .font(.headline)
                .foregroundStyle(Color.ink)
            if let verdict = game.verdict {
                Text(verdict.label)
                    .font(.title3.bold())
                    .foregroundStyle(Color.tone(verdict.tone))
                Text(verdict.message)
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
                    .fixedSize(horizontal: false, vertical: true)
                ForEach(Array(verdict.warnings.prefix(3).enumerated()), id: \.offset) { _, text in
                    Bullet(text: text, color: .warn)
                }
            } else if !game.registered {
                Text("O veredito sai no dia do jogo, com o sono da noite anterior.")
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
            } else {
                Text("Siga o plano de água da reposição no cartão abaixo.")
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
            }
        }
        .card()
    }
}

// MARK: - Carga

private struct LoadCard: View {
    let load: MobileSummary.Load

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            CardTitle(text: "Carga da semana", systemImage: "chart.bar.fill")
            HStack(alignment: .firstTextBaseline, spacing: 16) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(load.label)
                        .font(.system(size: 34, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(load.tone == "muted" ? Color.ink : Color.tone(load.tone))
                    Text("Aguda : crônica (ACWR)")
                        .font(.caption)
                        .foregroundStyle(Color.inkMuted)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    Text("\(load.weekDone) de \(max(load.weekPlanned, load.weekDone))")
                        .font(.title3.bold())
                        .monospacedDigit()
                        .foregroundStyle(Color.ink)
                    Text("dias de treino")
                        .font(.caption)
                        .foregroundStyle(Color.inkMuted)
                }
            }
            Text(load.zone)
                .font(.subheadline)
                .foregroundStyle(load.tone == "muted" ? Color.inkMuted : Color.tone(load.tone))

            if load.weeks.contains(where: { $0.total > 0 }) {
                Chart(load.weeks) { week in
                    BarMark(x: .value("Semana", week.week), y: .value("Carga", week.total))
                        .foregroundStyle(week.week == "Atual" ? Color.brand : Color.brand.opacity(0.35))
                        .cornerRadius(4)
                }
                .chartYAxis(.hidden)
                .chartXAxis {
                    AxisMarks { _ in
                        AxisValueLabel()
                    }
                }
                .frame(height: 90)
                Text("7 dias: \(Int(load.acute)) · média semanal de 28 dias: \(Int(load.chronic))")
                    .font(.caption)
                    .foregroundStyle(Color.inkMuted)
            }
        }
        .card()
    }
}

// MARK: - Sono e sinais

private struct VitalsRow: View {
    let sleep: MobileSummary.Sleep?
    let vitals: MobileSummary.Vitals

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            tile(
                title: "Sono",
                icon: "moon.zzz.fill",
                value: sleep.map { hours($0.minutes) } ?? "—",
                detail: sleepDetail,
                color: sleep?.poor == true ? .warn : .ink
            )
            VStack(spacing: 12) {
                tile(
                    title: "VFC",
                    icon: "waveform.path.ecg",
                    value: vitals.hrv.map { "\(Int($0.rounded())) ms" } ?? "—",
                    detail: vitals.hrvNormal.map { "Normal \(Int($0)) ms" },
                    color: .ink
                )
                tile(
                    title: "FC repouso",
                    icon: "heart.fill",
                    value: vitals.rhr.map { "\(Int($0.rounded())) bpm" } ?? "—",
                    detail: vitals.rhrNormal.map { "Média \(Int($0)) bpm" },
                    color: .ink
                )
            }
        }
    }

    private var sleepDetail: String? {
        guard let sleep else { return "Sem noite registrada" }
        var parts = [sleep.label]
        if let bed = sleep.bedtime, let wake = sleep.wake { parts.append("\(bed)–\(wake)") }
        if let eff = sleep.efficiency { parts.append("Eficiência \(Int(eff))%") }
        if let avg = sleep.avg7 { parts.append("Média 7d \(hours(avg))") }
        return parts.joined(separator: "\n")
    }

    private func hours(_ minutes: Double) -> String {
        let m = Int(minutes.rounded())
        return "\(m / 60)h\(String(format: "%02d", m % 60))"
    }

    private func tile(title: String, icon: String, value: String, detail: String?, color: Color) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            CardTitle(text: title, systemImage: icon)
            Text(value)
                .font(.title2.bold())
                .monospacedDigit()
                .foregroundStyle(color)
            if let detail {
                Text(detail)
                    .font(.caption)
                    .foregroundStyle(Color.inkMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .card()
    }
}

// MARK: - Últimos treinos

private struct RecentCard: View {
    let recent: [MobileSummary.Recent]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            CardTitle(text: "Últimos treinos", systemImage: "clock.arrow.circlepath")
            if recent.isEmpty {
                Text("Nenhum treino nos últimos dias.")
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
            }
            ForEach(recent) { item in
                HStack(alignment: .top, spacing: 12) {
                    Image(systemName: icon(item.kind))
                        .font(.body.weight(.semibold))
                        .foregroundStyle(item.kind == "FOOTBALL" ? Color.football : Color.brand)
                        .frame(width: 34, height: 34)
                        .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(item.title)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Color.ink)
                        Text(line(item))
                            .font(.caption)
                            .foregroundStyle(Color.inkMuted)
                        if let watch = item.watch {
                            Text(watch)
                                .font(.caption2)
                                .foregroundStyle(Color.inkMuted)
                        }
                    }
                    Spacer(minLength: 0)
                }
                if item.id != recent.last?.id {
                    Divider().overlay(Color.white.opacity(0.06))
                }
            }
        }
        .card()
    }

    private func line(_ item: MobileSummary.Recent) -> String {
        var parts = [item.date]
        if let min = item.durationMin { parts.append("\(Int(min)) min") }
        if let rpe = item.rpe { parts.append("RPE \(Int(rpe.rounded()))\(item.rpeEstimated ? " (estimado)" : "")") }
        parts.append(item.origin)
        return parts.joined(separator: " · ")
    }

    private func icon(_ kind: String) -> String {
        switch kind {
        case "GYM": return "dumbbell.fill"
        case "FOOTBALL": return "soccerball"
        case "CARDIO": return "figure.run"
        case "RECOVERY": return "figure.cooldown"
        default: return "figure.mixed.cardio"
        }
    }
}
