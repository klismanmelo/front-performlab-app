import SwiftUI

/// Aba Treino: o treino personalizado, o intervalado com timer e os treinos
/// feitos no iPhone.
/// Tudo funciona sem internet; o envio acontece junto com o Apple Health.
struct TrainView: View {
    @Environment(IntervalStore.self) private var store
    @Environment(CustomWorkoutStore.self) private var custom

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    CustomWorkoutCard()
                    if !custom.records.isEmpty {
                        CustomRecordsCard()
                    }
                    ForEach(IntervalProtocol.all) { p in
                        ProtocolCard(proto: p)
                    }
                    if !store.records.isEmpty {
                        RecordsCard(records: store.records)
                    }
                    Text("Sem internet no campo? Sem problema: o treino fica salvo no iPhone e vai para o Prime Atleta junto com os dados do Apple Watch. Se você gravou o treino no Watch também, os dois viram um só (FC e calorias do Watch, RPE e tiros do timer).")
                        .font(.caption)
                        .foregroundStyle(Color.inkMuted)
                        .padding(.horizontal, 4)
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
            }
            .background(Color.canvas.ignoresSafeArea())
            .navigationTitle("Treino")
            .refreshable {
                await IntervalQueue.shared.flush()
                await CustomWorkoutQueue.shared.flush()
                await custom.refreshLibrary(force: true)
            }
        }
    }
}

private struct ProtocolCard: View {
    @Environment(IntervalTimer.self) private var timer
    let proto: IntervalProtocol

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            CardTitle(text: "Intervalado com timer", systemImage: "timer")
            Text(proto.name)
                .font(.title3.bold())
                .foregroundStyle(Color.ink)
            Text(proto.drill)
                .font(.subheadline)
                .foregroundStyle(Color.inkMuted)

            VStack(spacing: 6) {
                ForEach(Array(proto.blocks.enumerated()), id: \.offset) { _, b in
                    HStack {
                        Label("\(b.workSec) s correndo", systemImage: "figure.run")
                            .foregroundStyle(Color.brand)
                        Spacer()
                        Text(b.restSec >= 60 ? "\(b.restSec / 60) min descanso" : "\(b.restSec) s descanso")
                            .foregroundStyle(Color.water)
                    }
                    .font(.subheadline.weight(.semibold))
                }
            }
            .padding(12)
            .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: 12, style: .continuous))

            Text("\(proto.rounds) rounds · cerca de \(Int((proto.totalSec / 60).rounded())) min · \(proto.prepSec) s para chegar no cone")
                .font(.caption)
                .foregroundStyle(Color.inkMuted)

            Button {
                timer.start(proto)
            } label: {
                Label("Começar", systemImage: "play.fill")
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(Color.brand, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .foregroundStyle(Color.onBrand)
            }
            .buttonStyle(.plain)
        }
        .card()
    }
}

private struct RecordsCard: View {
    let records: [IntervalRecord]

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            CardTitle(text: "Feitos no iPhone", systemImage: "clock.arrow.circlepath")
            ForEach(records) { r in
                HStack(alignment: .top, spacing: 10) {
                    Image(systemName: r.sentAt == nil ? "icloud.slash" : "checkmark.icloud.fill")
                        .foregroundStyle(r.sentAt == nil ? Color.warn : Color.brand)
                        .frame(width: 22)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(r.title)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Color.ink)
                        Text("\(r.endedAt.formatted(date: .abbreviated, time: .shortened)) · \(r.rounds) de \(r.roundsPlanned) rounds · \(r.durationMin) min\(r.rpe.map { " · RPE \($0)" } ?? "")")
                            .font(.caption)
                            .foregroundStyle(Color.inkMuted)
                        Text(r.sentAt == nil ? "Esperando internet para enviar" : "Enviado ao Prime Atleta")
                            .font(.caption2)
                            .foregroundStyle(r.sentAt == nil ? Color.warn : Color.inkMuted)
                    }
                    Spacer(minLength: 0)
                }
            }
        }
        .card()
    }
}

// MARK: - Timer

/// Tela cheia do timer: fase, contagem grande, round e o que vem depois.
/// No fim (ou ao encerrar antes), vira a tela de salvar.
struct IntervalTimerView: View {
    @Environment(IntervalTimer.self) private var timer
    @State private var confirmEnd = false

    var body: some View {
        Group {
            if let proto = timer.proto {
                if timer.isFinished {
                    IntervalFinishView(proto: proto)
                } else if let state = timer.state {
                    running(proto, state)
                }
            }
        }
        .preferredColorScheme(.dark)
    }

    private func running(_ proto: IntervalProtocol, _ state: IntervalProtocol.PhaseState) -> some View {
        let ph = state.phase
        let timeline = proto.timeline
        let next = state.index + 1 < timeline.count ? timeline[state.index + 1] : nil
        let isWork = ph.kind == .work
        let background: Color = isWork ? .brand : ph.kind == .rest ? Color.water.opacity(0.18) : .card
        let ink: Color = isWork ? .onBrand : .ink

        return VStack(spacing: 18) {
            HStack {
                Text(proto.name)
                    .font(.subheadline.weight(.semibold))
                Spacer()
                if ph.round > 0 {
                    Text("Round \(ph.round)/\(proto.rounds)")
                        .font(.headline)
                        .monospacedDigit()
                }
            }
            .foregroundStyle(ink.opacity(0.8))

            Spacer()

            Text(label(ph))
                .font(.system(size: 34, weight: .heavy, design: .rounded))
                .foregroundStyle(ink)
            Text(clock(state.remaining))
                .font(.system(size: 132, weight: .bold, design: .rounded))
                .monospacedDigit()
                .minimumScaleFactor(0.5)
                .lineLimit(1)
                .foregroundStyle(ink)
                .contentTransition(.numericText(countsDown: true))
            if isWork {
                Text("Tiro \(ph.block + 1) de \(proto.blocks.count)")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(ink.opacity(0.8))
            }
            Text(nextText(next))
                .font(.headline)
                .foregroundStyle(ink.opacity(0.75))
            if timer.isPaused {
                Label("Pausado", systemImage: "pause.fill")
                    .font(.headline)
                    .foregroundStyle(ink)
            }

            Spacer()

            ProgressStrip(timeline: timeline, index: state.index, onWork: isWork)

            HStack(spacing: 12) {
                controlButton(timer.isPaused ? "Continuar" : "Pausar", icon: timer.isPaused ? "play.fill" : "pause.fill", ink: ink) {
                    timer.togglePause()
                }
                controlButton("Pular descanso", icon: "forward.fill", ink: ink) {
                    timer.skipRest()
                }
                .disabled(isWork || timer.isPaused)
                .opacity(isWork || timer.isPaused ? 0.4 : 1)
            }
            Button("Encerrar treino") { confirmEnd = true }
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(ink.opacity(0.8))
        }
        .padding(20)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(background.ignoresSafeArea())
        .animation(.easeInOut(duration: 0.3), value: ph.kind)
        .confirmationDialog("Encerrar o treino agora?", isPresented: $confirmEnd, titleVisibility: .visible) {
            Button("Encerrar e salvar o que fiz") { timer.finish() }
            Button("Continuar treinando", role: .cancel) {}
        } message: {
            Text("Os tiros feitos até aqui entram no registro.")
        }
    }

    private func controlButton(_ title: String, icon: String, ink: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: icon)
                .font(.headline)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 16)
                .background(ink.opacity(0.12), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .foregroundStyle(ink)
        }
        .buttonStyle(.plain)
    }

    private func label(_ ph: IntervalProtocol.Phase) -> String {
        switch ph.kind {
        case .prep: return "PREPARE-SE"
        case .work: return "CORRE!"
        case .rest: return "DESCANSO"
        }
    }

    private func nextText(_ next: IntervalProtocol.Phase?) -> String {
        guard let next else { return "Último tiro!" }
        switch next.kind {
        case .work: return "Depois: corre \(Int(next.duration)) s"
        case .rest, .prep: return "Depois: descansa \(clock(next.duration))"
        }
    }
}

/// "1:05"
private func clock(_ seconds: Double) -> String {
    let s = max(0, Int(seconds.rounded(.up)))
    return String(format: "%d:%02d", s / 60, s % 60)
}

/// Barrinha com todas as fases do treino (largura proporcional ao tempo).
private struct ProgressStrip: View {
    let timeline: [IntervalProtocol.Phase]
    let index: Int
    let onWork: Bool

    var body: some View {
        GeometryReader { geo in
            let total = timeline.last?.end ?? 1
            let gap: CGFloat = 2
            let width = geo.size.width - gap * CGFloat(max(timeline.count - 1, 0))
            HStack(spacing: gap) {
                ForEach(Array(timeline.enumerated()), id: \.offset) { i, ph in
                    Capsule()
                        .fill(color(i, ph))
                        .frame(width: max(2, width * CGFloat(ph.duration / total)))
                }
            }
        }
        .frame(height: 8)
        .accessibilityHidden(true)
    }

    private func color(_ i: Int, _ ph: IntervalProtocol.Phase) -> Color {
        let done: Color = onWork ? .onBrand : .brand
        if i < index { return done }
        if i == index { return done.opacity(0.6) }
        return (onWork ? Color.onBrand : Color.ink).opacity(ph.kind == .work ? 0.3 : 0.12)
    }
}

// MARK: - Salvar

private struct IntervalFinishView: View {
    @Environment(IntervalTimer.self) private var timer
    @Environment(IntervalStore.self) private var store
    let proto: IntervalProtocol

    @State private var rpe: Int?
    @State private var notes = ""
    @State private var saving = false
    @State private var confirmDiscard = false

    var body: some View {
        let work = timer.work
        let rounds = proto.roundsCompleted(work)
        let minutes = timer.run.flatMap { r in r.endedAt.map { max(1, Int(($0.timeIntervalSince(r.startedAt) / 60).rounded())) } } ?? 0

        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(rounds == proto.rounds ? "Treino completo! 💪" : "Treino encerrado")
                            .font(.title.bold())
                            .foregroundStyle(Color.ink)
                        Text("\(rounds) de \(proto.rounds) rounds · \(work.count) tiros · \(minutes) min")
                            .font(.headline)
                            .foregroundStyle(Color.brand)
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        CardTitle(text: "Esforço percebido (RPE)")
                        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 5), spacing: 8) {
                            ForEach(1...10, id: \.self) { n in
                                Button {
                                    rpe = n
                                } label: {
                                    Text("\(n)")
                                        .font(.title3.weight(.bold))
                                        .monospacedDigit()
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 12)
                                        .background(rpe == n ? Color.brand : Color.cardRaised, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                                        .foregroundStyle(rpe == n ? Color.onBrand : Color.ink)
                                }
                                .buttonStyle(.plain)
                                .accessibilityAddTraits(rpe == n ? .isSelected : [])
                            }
                        }
                        Text("1 muito leve · 10 máximo. É o que calcula a carga do treino.")
                            .font(.caption)
                            .foregroundStyle(Color.inkMuted)
                    }
                    .card()

                    VStack(alignment: .leading, spacing: 10) {
                        CardTitle(text: "Notas")
                        TextField("Ex.: grama sintética, perna pesada no round 5", text: $notes, axis: .vertical)
                            .lineLimit(2...5)
                            .foregroundStyle(Color.ink)
                    }
                    .card()

                    Button {
                        Task { await save(work: work, rounds: rounds) }
                    } label: {
                        Text(saving ? "Salvando…" : "Salvar treino")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 16)
                            .background(rpe == nil ? Color.cardRaised : Color.brand, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .foregroundStyle(rpe == nil ? Color.inkMuted : Color.onBrand)
                    }
                    .buttonStyle(.plain)
                    .disabled(rpe == nil || saving || work.isEmpty)

                    Text("Fica salvo no iPhone na hora. Sem internet, vai para o Prime Atleta assim que ela voltar, junto com o Apple Watch.")
                        .font(.caption)
                        .foregroundStyle(Color.inkMuted)

                    Button("Descartar este treino", role: .destructive) { confirmDiscard = true }
                        .font(.subheadline)
                        .frame(maxWidth: .infinity)
                }
                .padding(16)
            }
            .background(Color.canvas.ignoresSafeArea())
            .confirmationDialog("Descartar o treino?", isPresented: $confirmDiscard, titleVisibility: .visible) {
                Button("Descartar", role: .destructive) { timer.reset() }
            } message: {
                Text("Ele não será registrado no Prime Atleta.")
            }
        }
    }

    private func save(work: [IntervalWork], rounds: Int) async {
        guard let run = timer.run, let endedAt = run.endedAt, !work.isEmpty else { return }
        saving = true
        let trimmed = notes.trimmingCharacters(in: .whitespacesAndNewlines)
        let record = IntervalRecord(
            id: UUID().uuidString.lowercased(),
            protocolSlug: proto.slug,
            title: proto.name,
            startedAt: run.startedAt,
            endedAt: endedAt,
            work: work,
            rounds: rounds,
            roundsPlanned: proto.rounds,
            rpe: rpe,
            notes: trimmed.isEmpty ? nil : trimmed,
            sentAt: nil
        )
        // Grava na fila do iPhone, fecha o timer e só então tenta enviar.
        await store.add(record)
        timer.reset()
        Task { await store.send() }
    }
}
