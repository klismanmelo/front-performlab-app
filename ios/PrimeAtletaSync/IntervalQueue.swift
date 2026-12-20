import Foundation

/// Um treino intervalado feito no timer do iPhone.
struct IntervalRecord: Codable, Identifiable, Hashable {
    /// Id gerado no iPhone. O servidor usa ele para não duplicar.
    let id: String
    let protocolSlug: String
    let title: String
    let startedAt: Date
    let endedAt: Date
    let work: [IntervalWork]
    let rounds: Int
    let roundsPlanned: Int
    let rpe: Int?
    let notes: String?
    /// Quando o servidor confirmou (nil: esperando internet).
    var sentAt: Date?

    var durationMin: Int { max(1, Int((endedAt.timeIntervalSince(startedAt) / 60).rounded())) }
}

/// Fila dos treinos intervalados, igual à da água: funciona sem internet.
///
/// Ao salvar, o treino é gravado num arquivo do iPhone antes de qualquer envio.
/// A fila vai para `POST /api/mobile/intervals` junto com o Apple Health (cada
/// envio do Saúde, automático ou no botão), ao abrir o app, quando a internet
/// volta e na atualização em segundo plano. Um treino só é marcado como enviado
/// quando o servidor confirma; reenviar o mesmo id não duplica.
///
/// Os enviados ficam na lista (os últimos 20) para a tela Treino mostrar.
actor IntervalQueue {
    static let shared = IntervalQueue()

    private static let keepSent = 20
    private var records: [IntervalRecord]
    private var flushing: Task<WaterQueue.FlushResult, Never>?

    private static var url: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appending(path: "fila-intervalado.json")
    }

    init() {
        let data = try? Data(contentsOf: Self.url)
        records = data.flatMap { try? JSONDecoder().decode([IntervalRecord].self, from: $0) } ?? []
    }

    var all: [IntervalRecord] { records }

    /// Guarda um treino novo. Volta a lista inteira para a tela.
    @discardableResult
    func add(_ record: IntervalRecord) -> [IntervalRecord] {
        records.insert(record, at: 0)
        save()
        return records
    }

    /// Envia os que faltam, do mais antigo para o mais novo. Chamadas durante um envio esperam por ele.
    @discardableResult
    func flush() async -> WaterQueue.FlushResult {
        if let flushing { return await flushing.value }
        let task = Task { await self.sendAll() }
        flushing = task
        let result = await task.value
        flushing = nil
        await IntervalStore.shared.setRecords(records)
        return result
    }

    /// Ao desconectar o iPhone: a fila era da conta antiga.
    func clear() {
        records = []
        save()
    }

    private func sendAll() async -> WaterQueue.FlushResult {
        guard Settings.isConnected else { return .done }
        for record in records.reversed() where record.sentAt == nil {
            do {
                try await APIClient.addInterval(record)
                mark(record.id) { $0.sentAt = Date() }
            } catch APIClient.APIError.unauthorized {
                return .unauthorized
            } catch APIClient.APIError.rejected(let message) {
                // Recusado de vez (ex.: treino de mais de 30 dias): não adianta repetir.
                records.removeAll { $0.id == record.id }
                save()
                await HomeStore.shared.report("Um treino intervalado foi recusado: \(message)")
            } catch {
                return .offline(error.localizedDescription)
            }
        }
        return .done
    }

    private func mark(_ id: String, _ change: (inout IntervalRecord) -> Void) {
        guard let index = records.firstIndex(where: { $0.id == id }) else { return }
        change(&records[index])
        // Guarda todos os pendentes e só os últimos enviados.
        var sent = 0
        records = records.filter { r in
            guard r.sentAt != nil else { return true }
            sent += 1
            return sent <= Self.keepSent
        }
        save()
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(records) else { return }
        try? data.write(to: Self.url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}
