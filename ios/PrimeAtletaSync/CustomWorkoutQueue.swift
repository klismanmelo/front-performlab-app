import Foundation
import Observation

/// Arquivos JSON do treino personalizado no iPhone (protegidos até o primeiro desbloqueio).
private enum WorkoutFile: String {
    case queue = "fila-personalizado.json"
    case draft = "rascunho-personalizado.json"
    case library = "biblioteca-exercicios.json"

    private var url: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appending(path: rawValue)
    }

    func load<T: Decodable>(_ type: T.Type) -> T? {
        (try? Data(contentsOf: url)).flatMap { try? JSONDecoder().decode(type, from: $0) }
    }

    func save<T: Encodable>(_ value: T) {
        guard let data = try? JSONEncoder().encode(value) else { return }
        try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    func delete() {
        try? FileManager.default.removeItem(at: url)
    }
}

/// Fila dos treinos personalizados, igual à do intervalado: o treino é gravado
/// no iPhone antes de qualquer envio e só é marcado como enviado quando o
/// servidor confirma. Reenviar o mesmo id não duplica.
actor CustomWorkoutQueue {
    static let shared = CustomWorkoutQueue()

    private static let keepSent = 20
    private var records: [CustomWorkoutRecord]
    private var flushing: Task<Bool, Never>?

    init() {
        records = WorkoutFile.queue.load([CustomWorkoutRecord].self) ?? []
    }

    var all: [CustomWorkoutRecord] { records }

    func add(_ record: CustomWorkoutRecord) -> [CustomWorkoutRecord] {
        records.insert(record, at: 0)
        save()
        return records
    }

    /// Apaga um treino da lista do iPhone (o que o servidor recusou).
    func remove(id: String) -> [CustomWorkoutRecord] {
        records.removeAll { $0.id == id }
        save()
        return records
    }

    /// Ao desconectar o iPhone: a fila era da conta antiga.
    func clear() {
        records = []
        WorkoutFile.queue.delete()
    }

    /// Envia os que faltam, do mais antigo para o mais novo. Chamadas durante
    /// um envio esperam por ele. Devolve se algum treino chegou ao servidor.
    @discardableResult
    func flush() async -> Bool {
        if let flushing { return await flushing.value }
        let task = Task { await self.sendAll() }
        flushing = task
        let sent = await task.value
        flushing = nil
        await CustomWorkoutStore.shared.setRecords(records)
        // Os exercícios criados sem internet e a "última vez" mudaram.
        if sent { await CustomWorkoutStore.shared.refreshLibrary(force: true) }
        return sent
    }

    private func sendAll() async -> Bool {
        guard Settings.isConnected else { return false }
        var sent = false
        for record in records.reversed() where record.isPending {
            do {
                try await APIClient.addWorkout(record)
                mark(record.id) { $0.sentAt = Date() }
                sent = true
            } catch APIClient.APIError.rejected(let message) {
                // Não adianta repetir, mas o treino não some: fica na lista com o motivo.
                mark(record.id) { $0.rejected = message }
            } catch {
                // Sem internet ou servidor fora: tenta de novo no próximo envio.
                return sent
            }
        }
        return sent
    }

    private func mark(_ id: String, _ change: (inout CustomWorkoutRecord) -> Void) {
        guard let index = records.firstIndex(where: { $0.id == id }) else { return }
        change(&records[index])
        // Guarda todos os que não foram e só os últimos enviados.
        var sent = 0
        records = records.filter { r in
            guard r.sentAt != nil else { return true }
            sent += 1
            return sent <= Self.keepSent
        }
        save()
    }

    private func save() { WorkoutFile.queue.save(records) }
}

/// Estado do treino personalizado para as telas: o treino em andamento, a
/// biblioteca de exercícios e os treinos salvos no iPhone.
@MainActor
@Observable
final class CustomWorkoutStore {
    static let shared = CustomWorkoutStore()

    /// Treino em andamento. Cada mudança é gravada: fechar o app não perde nada.
    private(set) var draft: WorkoutDraft?
    private(set) var records: [CustomWorkoutRecord] = []
    private(set) var library: [LibraryExercise]
    /// Treinos prontos: os modelos do site e os já feitos, para repetir.
    private(set) var saved: [SavedWorkout]
    /// O cronômetro parou sozinho por inatividade.
    private(set) var idlePaused = false

    private struct Library: Codable {
        let fetchedAt: Date
        let exercises: [LibraryExercise]
        /// Nil no arquivo gravado antes de existirem os treinos prontos.
        let workouts: [SavedWorkout]?
    }

    /// O treino como foi aberto, para saber se o atleta mexeu nele.
    private var opened: WorkoutDraft?

    private var libraryFetchedAt: Date?
    private static let libraryMaxAge: TimeInterval = 10 * 60

    var pendingCount: Int { records.filter(\.isPending).count }

    init() {
        draft = WorkoutFile.draft.load(WorkoutDraft.self)
        let stored = WorkoutFile.library.load(Library.self)
        library = stored?.exercises ?? []
        saved = stored?.workouts ?? []
        // Sem os treinos prontos, baixa de novo na primeira chance.
        libraryFetchedAt = stored?.workouts == nil ? nil : stored?.fetchedAt
        Task { self.records = await CustomWorkoutQueue.shared.all }
    }

    // MARK: - Treino em andamento

    /// Abre um treino novo, vazio ou a partir de um treino pronto (ou continua
    /// o que está em andamento).
    func begin(_ workout: SavedWorkout? = nil) {
        guard draft == nil else { return }
        draft = workout.map { WorkoutDraft($0) } ?? WorkoutDraft()
        opened = draft
    }

    /// Ao fechar a tela: um treino em que nada mudou não fica em andamento.
    func discardIfUntouched() {
        guard let draft, var opened else { return }
        opened.lastActivityAt = draft.lastActivityAt
        if draft == opened { discard() }
    }

    /// Muda o treino em andamento e grava no iPhone.
    func edit(_ change: (inout WorkoutDraft) -> Void) {
        guard var next = draft else { return }
        change(&next)
        guard next != draft else { return }
        next.lastActivityAt = Date()
        draft = next
        WorkoutFile.draft.save(next)
    }

    func toggleTimer() {
        idlePaused = false
        edit { d in
            if d.isRunning { d.pause() } else { d.start() }
        }
    }

    func checkIdle() {
        guard var next = draft, next.pauseIfIdle() else { return }
        draft = next
        idlePaused = true
        WorkoutFile.draft.save(next)
    }

    func discard() {
        draft = nil
        opened = nil
        idlePaused = false
        WorkoutFile.draft.delete()
    }

    /// Guarda o treino na fila do iPhone e encerra o rascunho. O envio vem depois.
    func finish() async -> Bool {
        checkIdle()
        guard let record = draft?.record() else { return false }
        records = await CustomWorkoutQueue.shared.add(record)
        discard()
        return true
    }

    // MARK: - Treinos salvos

    func setRecords(_ records: [CustomWorkoutRecord]) {
        self.records = records
    }

    func remove(id: String) async {
        records = await CustomWorkoutQueue.shared.remove(id: id)
    }

    /// Tenta enviar agora e atualiza o resumo do dia.
    func send() async {
        await CustomWorkoutQueue.shared.flush()
        await HomeStore.shared.refresh()
    }

    // MARK: - Biblioteca

    /// Baixa a biblioteca de exercícios. Sem internet, vale a última baixada.
    func refreshLibrary(force: Bool = false) async {
        guard Settings.isConnected else { return }
        if !force, let at = libraryFetchedAt, Date().timeIntervalSince(at) < Self.libraryMaxAge { return }
        guard let fresh = try? await APIClient.library(), Settings.isConnected else { return }
        library = fresh.exercises
        saved = fresh.workouts ?? []
        libraryFetchedAt = Date()
        WorkoutFile.library.save(Library(fetchedAt: Date(), exercises: fresh.exercises, workouts: fresh.workouts))
    }

    /// Ao desconectar o iPhone: tudo era da conta antiga.
    func clear() async {
        await CustomWorkoutQueue.shared.clear()
        records = []
        library = []
        saved = []
        libraryFetchedAt = nil
        WorkoutFile.library.delete()
        discard()
    }
}
