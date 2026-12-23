import Foundation

/// Como o exercício é medido (ExerciseTracking no servidor).
enum ExerciseTracking: String, Codable, CaseIterable {
    case repsLoad = "REPS_LOAD"
    case repsOnly = "REPS_ONLY"
    case repsHeight = "REPS_HEIGHT"
    case time = "TIME"
    case distance = "DISTANCE"

    /// Os tipos oferecidos ao criar um exercício, como no site.
    static let forNewExercise: [ExerciseTracking] = [.repsOnly, .repsLoad, .time]

    var label: String {
        switch self {
        case .repsLoad: return "Reps + carga"
        case .repsOnly: return "Repetições"
        case .repsHeight: return "Reps + altura"
        case .time: return "Tempo (s)"
        case .distance: return "Distância"
        }
    }

    /// Título da 1ª coluna da série (a que precisa estar preenchida para contar).
    var firstColumn: String {
        switch self {
        case .repsLoad, .repsOnly, .repsHeight: return "Reps"
        case .time: return "Tempo (s)"
        case .distance: return "Distância (m)"
        }
    }

    /// Título da 2ª coluna. No exercício por tempo é o lado (E, D ou os dois).
    var secondColumn: String {
        switch self {
        case .repsLoad: return "Carga (kg)"
        case .repsOnly: return "Carga extra (kg)"
        case .repsHeight: return "Altura (cm)"
        case .time: return "Lado"
        case .distance: return "Tempo (s)"
        }
    }

    var secondIsSide: Bool { self == .time }
    /// Reps e segundos são inteiros; distância aceita decimal.
    var firstIsDecimal: Bool { self == .distance }

    /// Maior valor que o servidor aceita em cada coluna.
    var firstMax: Double {
        switch self {
        case .repsLoad, .repsOnly, .repsHeight: return 500
        case .time: return 36_000
        case .distance: return 100_000
        }
    }

    var secondMax: Double {
        switch self {
        case .repsLoad, .repsOnly: return 1_000
        case .repsHeight: return 300
        case .time: return 0
        case .distance: return 36_000
        }
    }
}

enum BodySide: String, Codable, CaseIterable {
    case both = "BOTH"
    case left = "LEFT"
    case right = "RIGHT"

    var label: String {
        switch self {
        case .both: return "E/D"
        case .left: return "E"
        case .right: return "D"
        }
    }
}

/// Exercício da biblioteca (GET /api/mobile/exercises), guardado no iPhone.
struct LibraryExercise: Codable, Identifiable, Hashable {
    struct LastSet: Codable, Hashable {
        let a: Double?
        let b: Double?
        let side: String?
    }

    let id: String
    let name: String
    let aliases: [String]
    let tracking: ExerciseTracking
    let countsVolume: Bool
    /// "Última vez: 3 × 10 · 60 kg" ou "Primeira vez".
    let last: String
    let lastSets: [LastSet]

    /// Busca por nome ou apelido, sem ligar para acento e maiúscula. Todas as
    /// palavras precisam aparecer: "supino halter" acha "Supino inclinado com halteres".
    static func search(_ query: String, in library: [LibraryExercise]) -> [LibraryExercise] {
        let words = fold(query).split(separator: " ")
        guard !words.isEmpty else { return library }
        return library.filter { e in
            let text = fold(([e.name] + e.aliases).joined(separator: " "))
            return words.allSatisfy { text.contains($0) }
        }
    }

    private static func fold(_ text: String) -> String {
        text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "pt_BR"))
    }
}

/// Treino pronto do atleta: um modelo do site ("Qual treino hoje?") ou um
/// treino já feito, para repetir. Vem junto com a biblioteca.
struct SavedWorkout: Codable, Identifiable, Hashable {
    struct Exercise: Codable, Hashable {
        let exerciseId: String
        let name: String
        let tracking: ExerciseTracking
        let countsVolume: Bool
        let last: String
        /// "Meta 4 × 8 · RIR 2" (nil num treino já feito).
        let target: String?
        let sets: [LibraryExercise.LastSet]
    }

    let id: String
    /// Nil quando é a repetição de um treino feito.
    let templateId: String?
    let name: String
    /// ISO 8601 de quando foi feito (nil no modelo).
    let doneAt: String?
    let exercises: [Exercise]

    var setCount: Int { exercises.reduce(0) { $0 + $1.sets.count } }
}

/// Números como o atleta digita: "72,5" ou "72.5".
enum NumberText {
    static func parse(_ text: String) -> Double? {
        let t = text.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: ".")
        guard !t.isEmpty, let n = Double(t), n.isFinite, n >= 0 else { return nil }
        return n
    }

    static func format(_ value: Double?) -> String {
        guard let value else { return "" }
        let rounded = (value * 100).rounded() / 100
        if rounded == rounded.rounded() { return String(Int(rounded)) }
        return String(rounded).replacingOccurrences(of: ".", with: ",")
    }
}

// MARK: - Treino em andamento

/// Uma série na tela. `hintA`/`hintB` são os valores da última vez (ou da série
/// anterior): aparecem apagados e só entram se o atleta tocar em repetir.
struct DraftSet: Codable, Identifiable, Hashable {
    var id = UUID()
    var a = ""
    var b = ""
    var side: BodySide = .both
    var hintA = ""
    var hintB = ""

    /// Como no site: a série preenchida conta como feita.
    var isDone: Bool { (NumberText.parse(a) ?? 0) > 0 }
    /// Só a 2ª coluna preenchida: não entra no registro.
    var isIncomplete: Bool { !isDone && !b.trimmingCharacters(in: .whitespaces).isEmpty }
    var canRepeat: Bool { !isDone && !hintA.isEmpty }

    mutating func repeatLast() {
        a = hintA
        if b.isEmpty { b = hintB }
    }
}

struct DraftExercise: Codable, Identifiable, Hashable {
    static let maxSets = 30

    var id = UUID()
    /// Nil no exercício criado no iPhone: o servidor cria (ou acha) pelo nome.
    let exerciseId: String?
    let name: String
    let tracking: ExerciseTracking
    let countsVolume: Bool
    let last: String
    /// Meta do modelo, quando o treino saiu de um.
    var target: String?
    var sets: [DraftSet]

    init(_ e: LibraryExercise) {
        exerciseId = e.id
        name = e.name
        tracking = e.tracking
        countsVolume = e.countsVolume
        last = e.last
        sets = Self.hinted(e.lastSets)
    }

    init(_ e: SavedWorkout.Exercise) {
        exerciseId = e.exerciseId
        name = e.name
        tracking = e.tracking
        countsVolume = e.countsVolume
        last = e.last
        target = e.target
        sets = Self.hinted(e.sets)
    }

    /// Séries vazias com os números de referência como dica.
    private static func hinted(_ sets: [LibraryExercise.LastSet]) -> [DraftSet] {
        let hints = sets.prefix(maxSets).map { s in
            DraftSet(
                side: s.side.flatMap(BodySide.init(rawValue:)) ?? .both,
                hintA: NumberText.format(s.a),
                hintB: NumberText.format(s.b)
            )
        }
        return hints.isEmpty ? emptySets : hints
    }

    init(newName: String, tracking: ExerciseTracking) {
        exerciseId = nil
        name = newName
        self.tracking = tracking
        countsVolume = tracking == .repsLoad
        last = "Exercício novo"
        sets = Self.emptySets
    }

    private static var emptySets: [DraftSet] { (0..<3).map { _ in DraftSet() } }

    /// Série nova, com a anterior como dica para repetir num toque.
    mutating func addSet() {
        guard sets.count < Self.maxSets else { return }
        let previous = sets.last
        sets.append(DraftSet(
            side: previous?.side ?? .both,
            hintA: previous.map { $0.a.isEmpty ? $0.hintA : $0.a } ?? "",
            hintB: previous.map { $0.b.isEmpty ? $0.hintB : $0.b } ?? ""
        ))
    }
}

/// O treino sendo montado e feito. Fica gravado no iPhone a cada mudança.
struct WorkoutDraft: Codable, Hashable {
    static let maxExercises = 30
    static let maxMinutes = 600

    var title = ""
    /// Modelo de onde o treino saiu (nil: montado do zero ou repetido).
    var templateId: String?
    var exercises: [DraftExercise] = []
    var rpe: Int?
    var energy: Int?
    var soreness: Int?
    var equipment: String?
    var notes = ""
    var manualMinutes = ""
    var saveAsTemplate = false

    // Cronômetro: sai do relógio, então travar a tela não atrasa.
    /// Primeiro "Iniciar": liga a sessão ao treino do Watch pelo horário.
    var firstStartedAt: Date?
    /// Início do trecho em andamento (nil: parado).
    var runningSince: Date?
    /// Segundos dos trechos anteriores.
    var accumulated: Double = 0
    var lastActivityAt = Date()

    init(lastActivityAt: Date = Date()) {
        self.lastActivityAt = lastActivityAt
    }

    init(_ workout: SavedWorkout) {
        title = workout.name
        templateId = workout.templateId
        exercises = workout.exercises.prefix(Self.maxExercises).map { DraftExercise($0) }
    }

    var isRunning: Bool { runningSince != nil }
    var hasStarted: Bool { firstStartedAt != nil }

    func seconds(at now: Date = Date()) -> Double {
        accumulated + (runningSince.map { max(0, now.timeIntervalSince($0)) } ?? 0)
    }

    mutating func start(at now: Date = Date()) {
        guard runningSince == nil else { return }
        if firstStartedAt == nil { firstStartedAt = now }
        runningSince = now
        lastActivityAt = now
    }

    mutating func pause(at now: Date = Date()) {
        accumulated = seconds(at: now)
        runningSince = nil
    }

    /// Mais de 15 min sem mexer com o cronômetro rodando: pausa no momento em
    /// que ficou parado, para o tempo esquecido não entrar na duração (como no site).
    static let idleLimit: TimeInterval = 15 * 60

    mutating func pauseIfIdle(at now: Date = Date()) -> Bool {
        guard let runningSince else { return false }
        let last = max(lastActivityAt, runningSince)
        guard now.timeIntervalSince(last) >= Self.idleLimit else { return false }
        pause(at: last.addingTimeInterval(Self.idleLimit))
        return true
    }

    var doneSets: Int { exercises.reduce(0) { $0 + $1.sets.filter(\.isDone).count } }
    var totalSets: Int { exercises.reduce(0) { $0 + $1.sets.count } }
    var incompleteSets: Int { exercises.reduce(0) { $0 + $1.sets.filter(\.isIncomplete).count } }

    var volumeKg: Double {
        exercises.filter(\.countsVolume).reduce(0) { total, e in
            total + e.sets.filter(\.isDone).reduce(0) {
                $0 + (NumberText.parse($1.a) ?? 0) * (NumberText.parse($1.b) ?? 0)
            }
        }
    }

    var displayTitle: String {
        let t = title.trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? "Treino personalizado" : t
    }

    /// Duração digitada ou, sem ela, a do cronômetro. Nil sem nenhuma das duas.
    func minutes(at now: Date = Date()) -> Int? {
        if let typed = NumberText.parse(manualMinutes), typed.rounded() >= 1 {
            return Int(min(typed, Double(Self.maxMinutes)).rounded())
        }
        let timed = Int((seconds(at: now) / 60).rounded())
        return timed >= 1 ? min(timed, Self.maxMinutes) : nil
    }

    /// O treino pronto para a fila: só as séries feitas.
    func record(id: String = UUID().uuidString.lowercased(), at now: Date = Date()) -> CustomWorkoutRecord? {
        let done: [CustomWorkoutRecord.Exercise] = exercises.compactMap { e in
            let sets = e.sets.filter(\.isDone).map { WorkoutSet($0, tracking: e.tracking) }
            guard !sets.isEmpty else { return nil }
            return .init(exerciseId: e.exerciseId, name: e.name, tracking: e.tracking, sets: sets)
        }
        guard !done.isEmpty else { return nil }
        let note = notes.trimmingCharacters(in: .whitespacesAndNewlines)
        return CustomWorkoutRecord(
            id: id,
            templateId: templateId,
            title: String(displayTitle.prefix(60)),
            startedAt: firstStartedAt,
            endedAt: now,
            durationMin: minutes(at: now),
            rpe: rpe,
            energy: energy,
            soreness: soreness,
            equipment: equipment.map { [$0] } ?? [],
            notes: note.isEmpty ? nil : String(note.prefix(1000)),
            saveAsTemplate: saveAsTemplate,
            exercises: done
        )
    }
}

// MARK: - Treino salvo

/// Uma série como o servidor recebe.
struct WorkoutSet: Codable, Hashable {
    var reps: Int?
    var loadKg: Double?
    var heightCm: Double?
    var durationSec: Int?
    var distanceM: Double?
    var side: String?

    init(_ set: DraftSet, tracking: ExerciseTracking) {
        let a = min(NumberText.parse(set.a) ?? 0, tracking.firstMax)
        let b = NumberText.parse(set.b).map { min($0, tracking.secondMax) }
        switch tracking {
        case .repsLoad, .repsOnly:
            reps = Int(a.rounded())
            loadKg = b
        case .repsHeight:
            reps = Int(a.rounded())
            heightCm = b
        case .time:
            durationSec = Int(a.rounded())
            side = set.side.rawValue
        case .distance:
            distanceM = a
            durationSec = b.map { Int($0.rounded()) }
        }
    }
}

/// Treino personalizado salvo no iPhone. É também o corpo de POST /api/mobile/workouts.
struct CustomWorkoutRecord: Codable, Identifiable, Hashable {
    struct Exercise: Codable, Hashable {
        let exerciseId: String?
        let name: String
        let tracking: ExerciseTracking
        let sets: [WorkoutSet]
    }

    /// Id gerado no iPhone. O servidor usa ele para não duplicar.
    let id: String
    let templateId: String?
    let title: String
    let startedAt: Date?
    let endedAt: Date
    let durationMin: Int?
    let rpe: Int?
    let energy: Int?
    let soreness: Int?
    let equipment: [String]
    let notes: String?
    let saveAsTemplate: Bool
    let exercises: [Exercise]
    /// Quando o servidor confirmou (nil: ainda no iPhone).
    var sentAt: Date?
    /// Motivo, se o servidor recusou. Fica na lista até o atleta apagar.
    var rejected: String?

    var setCount: Int { exercises.reduce(0) { $0 + $1.sets.count } }
    var isPending: Bool { sentAt == nil && rejected == nil }
}
