import Foundation
import Observation
import WatchConnectivity

/// Manda ao iPhone os treinos feitos no Watch e guarda os últimos no relógio.
///
/// A entrega usa `transferUserInfo`: o watchOS guarda o treino numa fila e
/// entrega quando o iPhone estiver por perto (no campo sem o celular, sem
/// internet, tanto faz). O iPhone põe o treino na fila dele, que vai para o
/// Prime Atleta com o mesmo id: não duplica.
@MainActor
@Observable
final class PhoneLink: NSObject {
    static let shared = PhoneLink()

    struct Entry: Codable, Identifiable, Hashable {
        let record: IntervalRecord
        /// Quando o iPhone recebeu (nil: esperando o iPhone).
        var deliveredAt: Date?
        var id: String { record.id }
    }

    private(set) var history: [Entry] = []

    private static let keep = 15
    private static var url: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appending(path: "treinos-watch.json")
    }

    override init() {
        super.init()
        let data = try? Data(contentsOf: Self.url)
        history = data.flatMap { try? JSONDecoder().decode([Entry].self, from: $0) } ?? []
    }

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    var pendingCount: Int { history.filter { $0.deliveredAt == nil }.count }

    func send(_ record: IntervalRecord) {
        if !history.contains(where: { $0.id == record.id }) {
            history.insert(Entry(record: record, deliveredAt: nil), at: 0)
            trimAndSave()
        }
        transfer(record)
    }

    private func transfer(_ record: IntervalRecord) {
        guard let info = WatchLink.userInfo(for: record) else { return }
        let session = WCSession.default
        guard session.activationState == .activated else { return } // vai na ativação
        // Já está na fila do sistema? Não põe de novo.
        let queued = session.outstandingUserInfoTransfers.contains {
            WatchLink.record(from: $0.userInfo)?.id == record.id
        }
        if !queued { session.transferUserInfo(info) }
    }

    /// Ao ativar: o que ficou sem entregar e não está na fila do sistema vai de novo.
    fileprivate func resendPending() {
        for entry in history where entry.deliveredAt == nil {
            transfer(entry.record)
        }
    }

    fileprivate func markDelivered(_ id: String) {
        guard let i = history.firstIndex(where: { $0.id == id }) else { return }
        history[i].deliveredAt = Date()
        trimAndSave()
    }

    private func trimAndSave() {
        var delivered = 0
        history = history.filter { e in
            guard e.deliveredAt != nil else { return true }
            delivered += 1
            return delivered <= Self.keep
        }
        guard let data = try? JSONEncoder().encode(history) else { return }
        try? data.write(to: Self.url, options: [.atomic])
    }
}

extension PhoneLink: WCSessionDelegate {
    nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        guard activationState == .activated else { return }
        Task { @MainActor in self.resendPending() }
    }

    nonisolated func session(_ session: WCSession, didFinish userInfoTransfer: WCSessionUserInfoTransfer, error: Error?) {
        guard error == nil, let id = WatchLink.record(from: userInfoTransfer.userInfo)?.id else { return }
        Task { @MainActor in self.markDelivered(id) }
    }
}
