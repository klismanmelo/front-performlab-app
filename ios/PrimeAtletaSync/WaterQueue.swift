import Foundation
import Network

/// Um registro de água esperando para ir ao servidor.
struct WaterOp: Codable, Identifiable, Hashable {
    enum Kind: String, Codable {
        case add
        case remove
    }

    /// Id do copo (gerado no iPhone). O servidor usa ele para não duplicar.
    let id: String
    let kind: Kind
    /// Só no `add`.
    let ml: Int
    /// Quando o copo foi tomado (ou desfeito).
    let at: Date
    /// Dia do copo ("YYYY-MM-DD", fuso do Prime Atleta).
    let day: String
}

/// Fila de água que funciona sem internet.
///
/// Cada toque em "+250 mL" vira um `WaterOp` gravado num arquivo do iPhone
/// antes de qualquer envio. A fila é enviada em ordem quando há internet (ao
/// abrir o app, quando a internet volta, na atualização em segundo plano e
/// logo depois de cada registro). Um item só sai da fila quando o servidor
/// confirma. Se a resposta se perder no caminho, o mesmo id é reenviado e o
/// servidor ignora a repetição: nunca conta o mesmo copo duas vezes.
actor WaterQueue {
    static let shared = WaterQueue()

    private var ops: [WaterOp]
    private var flushing: Task<FlushResult, Never>?
    /// Id do copo que está indo para o servidor agora.
    private var inFlight: String?

    enum FlushResult {
        /// Tudo enviado (ou nada para enviar).
        case done
        /// Sem internet ou servidor fora: fica para a próxima.
        case offline(String)
        /// Token não vale mais.
        case unauthorized
    }

    private static var url: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appending(path: "fila-agua.json")
    }

    init() {
        let data = try? Data(contentsOf: Self.url)
        ops = data.flatMap { try? JSONDecoder().decode([WaterOp].self, from: $0) } ?? []
    }

    var pending: [WaterOp] { ops }

    /// Guarda um copo novo. Volta a fila inteira para a tela.
    @discardableResult
    func add(ml: Int, at: Date = Date()) -> [WaterOp] {
        ops.append(WaterOp(id: UUID().uuidString.lowercased(), kind: .add, ml: ml, at: at, day: AthleteDay.key(at)))
        save()
        return ops
    }

    /// Desfaz um copo. Se ele ainda nem saiu do iPhone, só tira da fila.
    @discardableResult
    func remove(id: String, day: String) -> [WaterOp] {
        if id != inFlight, let index = ops.firstIndex(where: { $0.id == id && $0.kind == .add }) {
            ops.remove(at: index)
        } else if !ops.contains(where: { $0.id == id && $0.kind == .remove }) {
            ops.append(WaterOp(id: id, kind: .remove, ml: 0, at: Date(), day: day))
        }
        save()
        return ops
    }

    /// Envia a fila em ordem. Chamadas durante um envio esperam por ele.
    @discardableResult
    func flush() async -> FlushResult {
        if let flushing { return await flushing.value }
        let task = Task { await self.sendAll() }
        flushing = task
        let result = await task.value
        flushing = nil
        await HomeStore.shared.setPending(ops)
        return result
    }

    /// Ao desconectar o iPhone: a fila era da conta antiga.
    func clear() {
        ops = []
        save()
    }

    private func sendAll() async -> FlushResult {
        guard Settings.isConnected else { return .done }
        defer { inFlight = nil }
        while let op = ops.first {
            inFlight = op.id
            do {
                switch op.kind {
                case .add: try await APIClient.addWater(id: op.id, ml: op.ml, at: op.at)
                case .remove: try await APIClient.removeWater(id: op.id, day: op.day)
                }
                drop(op)
            } catch APIClient.APIError.unauthorized {
                return .unauthorized
            } catch APIClient.APIError.rejected(let message) {
                // Recusado de vez (ex.: registro de mais de 7 dias): não adianta repetir.
                drop(op)
                await HomeStore.shared.report("Um registro de água foi recusado: \(message)")
            } catch {
                return .offline(error.localizedDescription)
            }
        }
        return .done
    }

    private func drop(_ op: WaterOp) {
        ops.removeAll { $0 == op }
        save()
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(ops) else { return }
        try? data.write(to: Self.url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}

/// Avisa quando a internet volta, para enviar a fila de água na hora.
final class NetworkWatcher {
    static let shared = NetworkWatcher()
    private let monitor = NWPathMonitor()
    private var wasOnline: Bool?

    func start() {
        monitor.pathUpdateHandler = { [weak self] path in
            let online = path.status == .satisfied
            Task { @MainActor in HomeStore.shared.setOnline(online) }
            if online, self?.wasOnline == false {
                Task { await HomeStore.shared.refresh() }
            }
            self?.wasOnline = online
        }
        monitor.start(queue: DispatchQueue(label: "com.primeatleta.sync.network"))
    }
}
