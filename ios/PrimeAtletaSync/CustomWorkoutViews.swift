import SwiftUI
import UIKit

/// Cartão da aba Treino: começa um treino personalizado ou continua o que está em andamento.
struct CustomWorkoutCard: View {
    @Environment(CustomWorkoutStore.self) private var store
    @State private var isOpen = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            CardTitle(text: "Treino personalizado", systemImage: "dumbbell.fill")
            if let draft = store.draft {
                Text(draft.displayTitle)
                    .font(.display(.title3))
                    .foregroundStyle(Color.ink)
                Text("Em andamento · \(draft.doneSets) de \(draft.totalSets) séries feitas")
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
            } else {
                Text("Monte e registre o seu treino")
                    .font(.display(.title3))
                    .foregroundStyle(Color.ink)
                Text("Escolha os exercícios, anote as séries com reps e carga ou tempo e salve com o RPE.")
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
            }
            Button {
                store.begin()
                isOpen = true
            } label: {
                PrimaryLabel(
                    text: store.draft == nil ? "Novo treino" : "Continuar treino",
                    systemImage: store.draft == nil ? "plus" : "play.fill"
                )
            }
            .buttonStyle(.plain)
            if store.draft == nil, !store.saved.isEmpty {
                savedList
            }
        }
        .card()
        .fullScreenCover(isPresented: $isOpen) {
            CustomWorkoutView()
                .environment(store)
                .preferredColorScheme(.dark)
        }
    }

    /// Os treinos do site (e os já feitos), prontos para começar.
    private var savedList: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Meus treinos")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Color.ink)
                .padding(.top, 4)
            ForEach(store.saved) { workout in
                Button {
                    store.begin(workout)
                    isOpen = true
                } label: {
                    HStack(spacing: 10) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(workout.name)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(Color.ink)
                                .multilineTextAlignment(.leading)
                            Text(details(workout))
                                .font(.caption)
                                .foregroundStyle(Color.inkMuted)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(Color.inkMuted)
                    }
                    .padding(12)
                    .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func details(_ workout: SavedWorkout) -> String {
        let exercises = workout.exercises.count == 1 ? "1 exercício" : "\(workout.exercises.count) exercícios"
        let sets = workout.setCount == 1 ? "1 série" : "\(workout.setCount) séries"
        guard let done = workout.doneAt.flatMap(ISODate.parse) else { return "\(exercises) · \(sets)" }
        return "\(exercises) · \(sets) · feito em \(done.formatted(.dateTime.day().month(.abbreviated)))"
    }
}

private struct PrimaryLabel: View {
    let text: String
    var systemImage: String?
    var enabled = true

    var body: some View {
        HStack(spacing: 8) {
            if let systemImage { Image(systemName: systemImage) }
            Text(text)
        }
        .font(.headline)
        .frame(maxWidth: .infinity)
        .padding(.vertical, 14)
        .background(enabled ? Color.brand : Color.cardRaised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
        .foregroundStyle(enabled ? Color.onBrand : Color.inkMuted)
    }
}

/// Treinos personalizados salvos neste iPhone e se já foram enviados.
struct CustomRecordsCard: View {
    @Environment(CustomWorkoutStore.self) private var store

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            CardTitle(text: "Personalizados neste iPhone", systemImage: "clock.arrow.circlepath")
            ForEach(store.records) { r in
                HStack(alignment: .top, spacing: 10) {
                    Image(systemName: icon(r))
                        .foregroundStyle(color(r))
                        .frame(width: 22)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(r.title)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Color.ink)
                        Text(details(r))
                            .font(.caption)
                            .foregroundStyle(Color.inkMuted)
                        Text(status(r))
                            .font(.caption2)
                            .foregroundStyle(r.sentAt == nil ? color(r) : Color.inkMuted)
                    }
                    Spacer(minLength: 0)
                    if r.rejected != nil {
                        Button {
                            Task { await store.remove(id: r.id) }
                        } label: {
                            Image(systemName: "trash")
                                .frame(width: 44, height: 44)
                        }
                        .foregroundStyle(Color.inkMuted)
                        .accessibilityLabel("Apagar \(r.title)")
                    }
                }
            }
        }
        .card()
    }

    private func icon(_ r: CustomWorkoutRecord) -> String {
        if r.rejected != nil { return "exclamationmark.triangle.fill" }
        return r.sentAt == nil ? "icloud.slash" : "checkmark.icloud.fill"
    }

    private func color(_ r: CustomWorkoutRecord) -> Color {
        if r.rejected != nil { return .bad }
        return r.sentAt == nil ? .warn : .brand
    }

    private func status(_ r: CustomWorkoutRecord) -> String {
        if let reason = r.rejected { return "Não foi aceito pelo servidor: \(reason)" }
        return r.sentAt == nil ? "Salvo no iPhone, esperando envio" : "Enviado ao Prime Atleta"
    }

    private func details(_ r: CustomWorkoutRecord) -> String {
        var parts = [
            r.endedAt.formatted(date: .abbreviated, time: .shortened),
            r.setCount == 1 ? "1 série" : "\(r.setCount) séries",
        ]
        if let min = r.durationMin { parts.append("\(min) min") }
        if let rpe = r.rpe { parts.append("RPE \(rpe)") }
        return parts.joined(separator: " · ")
    }
}

// MARK: - Registrar

/// Tela cheia do treino personalizado: nome, cronômetro, exercícios e o fim (RPE).
private struct CustomWorkoutView: View {
    @Environment(CustomWorkoutStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var picking = false
    @State private var confirmDiscard = false
    @State private var saving = false

    var body: some View {
        NavigationStack {
            Group {
                // Ao salvar, o rascunho acaba um instante antes de a tela fechar.
                if let draft = store.draft {
                    form(draft)
                } else {
                    Color.canvas
                }
            }
            .background(Color.canvas.ignoresSafeArea())
            .navigationTitle("Treino personalizado")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fechar") { close() }
                }
                ToolbarItem(placement: .primaryAction) {
                    Button(role: .destructive) {
                        confirmDiscard = true
                    } label: {
                        Image(systemName: "trash")
                    }
                    .accessibilityLabel("Descartar treino")
                }
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("OK") { hideKeyboard() }
                }
            }
            .confirmationDialog("Descartar este treino?", isPresented: $confirmDiscard, titleVisibility: .visible) {
                Button("Descartar", role: .destructive) {
                    store.discard()
                    dismiss()
                }
            } message: {
                Text("Os exercícios e séries anotados serão apagados.")
            }
            .sheet(isPresented: $picking) {
                ExercisePicker { exercise in
                    store.edit { $0.exercises.append(exercise) }
                }
                .environment(store)
                .preferredColorScheme(.dark)
            }
        }
        .tint(Color.brand)
        .task {
            while !Task.isCancelled {
                store.checkIdle()
                try? await Task.sleep(for: .seconds(15))
            }
        }
        .task { await store.refreshLibrary() }
    }

    private func form(_ draft: WorkoutDraft) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                header(draft)
                ForEach(draft.exercises) { exercise in
                    ExerciseCard(exercise: exercise)
                }
                addButton(draft)
                if !draft.exercises.isEmpty {
                    FinishCard(draft: draft)
                    saveSection(draft)
                }
            }
            .padding(16)
        }
        .scrollDismissesKeyboard(.interactively)
    }

    private func header(_ draft: WorkoutDraft) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            TextField("Nome do treino (ex.: Peito e tríceps)", text: store.binding(\.title))
                .font(.display(.title3))
                .foregroundStyle(Color.ink)
                .submitLabel(.done)
            Divider().overlay(Color.white.opacity(0.08))
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    TimelineView(.periodic(from: .now, by: 1)) { context in
                        Text(clock(draft.seconds(at: context.date)))
                            .font(.metric(34))
                            .foregroundStyle(draft.isRunning ? Color.ink : Color.inkMuted)
                    }
                    Text("\(draft.doneSets) de \(draft.totalSets) séries · \(Int(draft.volumeKg.rounded()).formatted()) kg")
                        .font(.caption)
                        .foregroundStyle(Color.inkMuted)
                }
                Spacer(minLength: 0)
                Button {
                    store.toggleTimer()
                } label: {
                    Label(
                        draft.isRunning ? "Pausar" : draft.hasStarted ? "Retomar" : "Iniciar",
                        systemImage: draft.isRunning ? "pause.fill" : "play.fill"
                    )
                    .font(.headline)
                    .padding(.horizontal, 18)
                    .padding(.vertical, 12)
                    .background(draft.isRunning ? Color.cardRaised : Color.brand, in: Capsule())
                    .foregroundStyle(draft.isRunning ? Color.ink : Color.onBrand)
                }
                .buttonStyle(.plain)
            }
            if store.idlePaused {
                Label("Pausei o cronômetro depois de 15 min sem anotações. Toque em Retomar para continuar.", systemImage: "pause.circle.fill")
                    .font(.caption)
                    .foregroundStyle(Color.warn)
            }
        }
        .card()
    }

    private func addButton(_ draft: WorkoutDraft) -> some View {
        Button {
            hideKeyboard()
            picking = true
        } label: {
            Label("Adicionar exercício", systemImage: "plus")
                .font(.headline)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 16)
                .foregroundStyle(Color.brand)
                .overlay(
                    RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
                        .strokeBorder(Color.brand.opacity(0.5), style: StrokeStyle(lineWidth: 1, dash: [6, 4]))
                )
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(draft.exercises.count >= WorkoutDraft.maxExercises)
    }

    @ViewBuilder
    private func saveSection(_ draft: WorkoutDraft) -> some View {
        let canSave = draft.doneSets > 0 && draft.rpe != nil && !saving
        VStack(alignment: .leading, spacing: 10) {
            if draft.incompleteSets > 0 {
                Label(incompleteWarning(draft.incompleteSets), systemImage: "exclamationmark.triangle.fill")
                .font(.caption)
                .foregroundStyle(Color.warn)
            }
            Button {
                Task { await save() }
            } label: {
                PrimaryLabel(text: saving ? "Salvando…" : "Salvar treino", enabled: canSave)
            }
            .buttonStyle(.plain)
            .disabled(!canSave)
            Text(saveHint(draft))
                .font(.caption)
                .foregroundStyle(Color.inkMuted)
        }
    }

    private func incompleteWarning(_ count: Int) -> String {
        if count == 1 { return "1 série está sem reps, tempo ou distância e não entra no registro." }
        return "\(count) séries estão sem reps, tempo ou distância e não entram no registro."
    }

    private func saveHint(_ draft: WorkoutDraft) -> String {
        if draft.doneSets == 0 { return "Preencha pelo menos uma série para salvar." }
        if draft.rpe == nil { return "Escolha o RPE para salvar." }
        if draft.minutes() == nil { return "Sem duração, o treino não entra no cálculo da carga. Digite os minutos se quiser contar." }
        return "Fica salvo no iPhone na hora. Sem internet, vai para o Prime Atleta assim que ela voltar."
    }

    private func save() async {
        hideKeyboard()
        saving = true
        defer { saving = false }
        guard await store.finish() else { return }
        dismiss()
        Task { await store.send() }
    }

    /// Fecha a tela. O treino continua em andamento; se nada foi feito, some.
    private func close() {
        store.discardIfUntouched()
        dismiss()
    }
}

private struct ExerciseCard: View {
    @Environment(CustomWorkoutStore.self) private var store
    let exercise: DraftExercise
    @State private var confirmRemove = false

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(exercise.name)
                        .font(.headline)
                        .foregroundStyle(Color.ink)
                    if let target = exercise.target {
                        Text(target)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(Color.brand)
                    }
                    Text(exercise.last)
                        .font(.caption)
                        .foregroundStyle(Color.inkMuted)
                }
                Spacer(minLength: 0)
                Button {
                    // Só pergunta se há série anotada para perder.
                    if exercise.sets.contains(where: \.isDone) { confirmRemove = true } else { remove() }
                } label: {
                    Image(systemName: "xmark")
                        .font(.subheadline.weight(.semibold))
                        .frame(width: 44, height: 36)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .foregroundStyle(Color.inkMuted)
                .accessibilityLabel("Remover \(exercise.name)")
            }

            HStack(spacing: 8) {
                Text("Nº").frame(width: 24)
                Text(exercise.tracking.firstColumn).frame(maxWidth: .infinity)
                Text(exercise.tracking.secondColumn).frame(maxWidth: .infinity)
                Color.clear.frame(width: 44, height: 1)
            }
            .font(.caption2.weight(.semibold))
            .foregroundStyle(Color.inkMuted)

            ForEach(Array(exercise.sets.enumerated()), id: \.element.id) { index, set in
                SetRow(number: index + 1, row: set, exercise: exercise)
            }

            HStack(spacing: 10) {
                smallButton("Série", icon: "plus") {
                    store.editExercise(exercise.id) { $0.addSet() }
                }
                .disabled(exercise.sets.count >= DraftExercise.maxSets)
                smallButton("Série", icon: "minus") {
                    store.editExercise(exercise.id) { if $0.sets.count > 1 { $0.sets.removeLast() } }
                }
                .disabled(exercise.sets.count <= 1)
                .accessibilityLabel("Remover a última série")
            }
        }
        .card()
        .confirmationDialog("Remover \(exercise.name)?", isPresented: $confirmRemove, titleVisibility: .visible) {
            Button("Remover", role: .destructive) { remove() }
        } message: {
            Text("As séries anotadas deste exercício serão apagadas.")
        }
    }

    private func remove() {
        store.edit { d in d.exercises.removeAll { $0.id == exercise.id } }
    }

    private func smallButton(_ title: String, icon: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: icon)
                .font(.subheadline.weight(.semibold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 10)
                .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                .foregroundStyle(Color.ink)
        }
        .buttonStyle(.plain)
    }
}

private struct SetRow: View {
    @Environment(CustomWorkoutStore.self) private var store
    let number: Int
    let row: DraftSet
    let exercise: DraftExercise

    var body: some View {
        HStack(spacing: 8) {
            Text("\(number)")
                .font(.subheadline.weight(.semibold))
                .monospacedDigit()
                .foregroundStyle(Color.inkMuted)
                .frame(width: 24)
            field(\.a, hint: row.hintA, label: exercise.tracking.firstColumn, decimal: exercise.tracking.firstIsDecimal)
            if exercise.tracking.secondIsSide {
                Picker("Lado", selection: side) {
                    ForEach(BodySide.allCases, id: \.self) { Text($0.label).tag($0) }
                }
                .pickerStyle(.menu)
                .frame(maxWidth: .infinity)
            } else {
                field(\.b, hint: row.hintB, label: exercise.tracking.secondColumn, decimal: true)
            }
            Button {
                store.editSet(row.id, in: exercise.id) { $0.repeatLast() }
            } label: {
                Image(systemName: statusIcon)
                    .font(.title2)
                    .foregroundStyle(statusColor)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .allowsHitTesting(row.canRepeat)
            .accessibilityLabel(statusLabel)
        }
    }

    private var statusIcon: String {
        if row.isDone { return "checkmark.circle.fill" }
        return row.canRepeat ? "arrow.uturn.down.circle" : "circle"
    }

    private var statusColor: Color {
        row.isDone || row.canRepeat ? .brand : .inkMuted.opacity(0.4)
    }

    private var statusLabel: String {
        if row.isDone { return "Série \(number) feita" }
        return row.canRepeat ? "Repetir \(row.hintA) na série \(number)" : "Série \(number) vazia"
    }

    private var side: Binding<BodySide> {
        Binding(
            get: { row.side },
            set: { value in store.editSet(row.id, in: exercise.id) { $0.side = value } }
        )
    }

    private func field(_ key: WritableKeyPath<DraftSet, String>, hint: String, label: String, decimal: Bool) -> some View {
        TextField(
            label,
            text: Binding(
                get: { row[keyPath: key] },
                set: { value in store.editSet(row.id, in: exercise.id) { $0[keyPath: key] = value } }
            ),
            prompt: Text(hint.isEmpty ? "–" : hint).foregroundStyle(Color.inkMuted.opacity(0.5))
        )
        .keyboardType(decimal ? .decimalPad : .numberPad)
        .multilineTextAlignment(.center)
        .font(.display(.title3, .semibold))
        .monospacedDigit()
        .foregroundStyle(Color.ink)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity)
        .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
        .accessibilityLabel("\(label), série \(number)")
    }
}

/// "Ao finalizar", como no site: RPE, duração, energia, dor, equipamento e notas.
private struct FinishCard: View {
    @Environment(CustomWorkoutStore.self) private var store
    let draft: WorkoutDraft

    /// As mesmas opções do site (lib/constants.ts).
    private static let equipment = ["Colete 10 kg", "Minibands", "Elástico"]

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            CardTitle(text: "Ao finalizar", systemImage: "flag.checkered")

            VStack(alignment: .leading, spacing: 8) {
                Text("Esforço percebido (RPE)").font(.subheadline.weight(.semibold))
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 5), spacing: 8) {
                    ForEach(1...10, id: \.self) { n in
                        Button {
                            store.edit { $0.rpe = n }
                        } label: {
                            Text("\(n)")
                                .font(.display(.title3))
                                .monospacedDigit()
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .background(draft.rpe == n ? Color.brand : Color.cardRaised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                                .foregroundStyle(draft.rpe == n ? Color.onBrand : Color.ink)
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(draft.rpe == n ? .isSelected : [])
                    }
                }
                Text("1 muito leve · 10 máximo")
                    .font(.caption)
                    .foregroundStyle(Color.inkMuted)
            }

            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text("Duração (min)")
                    Spacer()
                    TextField("Duração", text: store.binding(\.manualMinutes), prompt: Text("cronômetro"))
                        .keyboardType(.numberPad)
                        .multilineTextAlignment(.trailing)
                        .frame(width: 130)
                }
                Text("Deixe vazio para usar o cronômetro. Preencha se está registrando depois do treino.")
                    .font(.caption)
                    .foregroundStyle(Color.inkMuted)
            }

            optionRow("Energia (1–5)", selection: store.binding(\.energy), range: 1...5)
            optionRow("Dor muscular (0–10)", selection: store.binding(\.soreness), range: 0...10)

            HStack {
                Text("Equipamento")
                Spacer()
                Picker("Equipamento", selection: store.binding(\.equipment)) {
                    Text("Nenhum extra").tag(String?.none)
                    ForEach(Self.equipment, id: \.self) { Text($0).tag(String?.some($0)) }
                }
                .pickerStyle(.menu)
            }

            TextField("Notas: como se sentiu, dores, ajustes de carga…", text: store.binding(\.notes), axis: .vertical)
                .lineLimit(2...5)
                .padding(12)
                .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))

            Toggle(isOn: store.binding(\.saveAsTemplate)) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Salvar como meu treino")
                    Text("Aparece em \"Qual treino hoje?\" no site. Um treino com o mesmo nome é atualizado.")
                        .font(.caption)
                        .foregroundStyle(Color.inkMuted)
                }
            }
            .tint(Color.brand)
        }
        .font(.subheadline)
        .foregroundStyle(Color.ink)
        .card()
    }

    private func optionRow(_ title: String, selection: Binding<Int?>, range: ClosedRange<Int>) -> some View {
        HStack {
            Text(title)
            Spacer()
            Picker(title, selection: selection) {
                Text("–").tag(Int?.none)
                ForEach(Array(range), id: \.self) { Text("\($0)").tag(Int?.some($0)) }
            }
            .pickerStyle(.menu)
        }
    }
}

// MARK: - Escolher exercício

/// Busca na biblioteca guardada no iPhone ou cria um exercício com outro nome.
private struct ExercisePicker: View {
    @Environment(CustomWorkoutStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let onPick: (DraftExercise) -> Void

    @State private var search = ""
    @State private var tracking: ExerciseTracking = .repsLoad

    var body: some View {
        let query = search.trimmingCharacters(in: .whitespacesAndNewlines)
        let results = LibraryExercise.search(query, in: store.library)
        let exists = store.library.contains { $0.name.caseInsensitiveCompare(query) == .orderedSame }

        NavigationStack {
            List {
                if store.library.isEmpty {
                    Section {
                        Text("A biblioteca ainda não foi baixada. Abra o app com internet uma vez, ou digite o nome na busca para criar o exercício agora.")
                            .font(.subheadline)
                            .foregroundStyle(Color.inkMuted)
                    }
                    .listRowBackground(Color.card)
                }
                if !results.isEmpty {
                    Section {
                        ForEach(results) { e in
                            Button {
                                pick(DraftExercise(e))
                            } label: {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(e.name).foregroundStyle(Color.ink)
                                    Text(e.last)
                                        .font(.caption)
                                        .foregroundStyle(Color.inkMuted)
                                }
                            }
                        }
                    }
                    .listRowBackground(Color.card)
                }
                if query.count >= 2, !exists {
                    Section("Não está na lista?") {
                        Picker("Como medir", selection: $tracking) {
                            ForEach(ExerciseTracking.forNewExercise, id: \.self) { Text($0.label).tag($0) }
                        }
                        Button {
                            pick(DraftExercise(newName: String(query.prefix(60)), tracking: tracking))
                        } label: {
                            Label("Criar \"\(String(query.prefix(60)))\"", systemImage: "plus.circle.fill")
                        }
                    }
                    .listRowBackground(Color.card)
                }
            }
            .canvasBackground()
            .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always), prompt: "Buscar ou criar exercício")
            .autocorrectionDisabled()
            .navigationTitle("Adicionar exercício")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancelar") { dismiss() }
                }
            }
        }
        .tint(Color.brand)
        .task { await store.refreshLibrary() }
    }

    private func pick(_ exercise: DraftExercise) {
        onPick(exercise)
        dismiss()
    }
}

// MARK: - Ajudas

extension CustomWorkoutStore {
    /// Campo do treino em andamento ligado a um controle da tela.
    func binding<T>(_ key: WritableKeyPath<WorkoutDraft, T>) -> Binding<T> {
        Binding(
            get: { (self.draft ?? WorkoutDraft())[keyPath: key] },
            set: { value in self.edit { $0[keyPath: key] = value } }
        )
    }

    func editExercise(_ id: UUID, _ change: (inout DraftExercise) -> Void) {
        edit { d in
            guard let i = d.exercises.firstIndex(where: { $0.id == id }) else { return }
            change(&d.exercises[i])
        }
    }

    func editSet(_ id: UUID, in exercise: UUID, _ change: (inout DraftSet) -> Void) {
        editExercise(exercise) { e in
            guard let i = e.sets.firstIndex(where: { $0.id == id }) else { return }
            change(&e.sets[i])
        }
    }
}

/// "5:03" ou "1:05:03"
private func clock(_ seconds: Double) -> String {
    let s = Int(seconds)
    let rest = String(format: "%02d:%02d", s / 60 % 60, s % 60)
    return s >= 3600 ? "\(s / 3600):\(rest)" : rest
}

@MainActor
private func hideKeyboard() {
    UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
}
