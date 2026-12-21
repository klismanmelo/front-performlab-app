import Foundation
import Observation

/// Copo mostrado na tela: os que o servidor já tem mais os que estão na fila.
struct WaterItem: Identifiable, Hashable {
    let id: String
    let ml: Double
    let at: Date
    let day: String
    /// Ainda não chegou ao servidor (sem internet).
    let pending: Bool
}

/// Água de hoje como a tela mostra, já contando a fila offline.
struct WaterToday {
    let items: [WaterItem]
    let totalMl: Double
    let goalMl: Double
    let healthMl: Double?
    let reason: String?
    let alert: String?
    let pendingCount: Int

    var progress: Double { goalMl > 0 ? min(totalMl / goalMl, 1) : 0 }
    var reached: Bool { totalMl >= goalMl }
}

/// Estado da tela Hoje: o último resumo do servidor (guardado para abrir sem
/// internet) e a fila de água.
@MainActor
@Observable
final class HomeStore {
    static let shared = HomeStore()

    private(set) var summary: MobileSummary?
    private(set) var fetchedAt: Date?
    private(set) var isLoading = false
    /// Último erro ao atualizar (nil quando deu certo).
    private(set) var loadError: String?
    /// Aviso de um registro de água recusado pelo servidor.
    var notice: String?
    private(set) var pending: [WaterOp] = []
    private(set) var isOnline = true

    private var refreshing: Task<Void, Never>?
    private var refreshAgain = false

    init() {
        if let cached = SummaryCache.load() {
            summary = cached.summary
            fetchedAt = cached.fetchedAt
        }
        Task { self.pending = await WaterQueue.shared.pending }
    }

    // MARK: - Atualizar

    /// Envia a fila de água e baixa o resumo de novo. Chamadas durante uma
    /// atualização fazem mais uma rodada no fim (para pegar o último copo).
    func refresh() async {
        guard Settings.isConnected else { return }
        if let refreshing {
            refreshAgain = true
            await refreshing.value
            return
        }
        let task = Task { await self.runRefresh() }
        refreshing = task
        await task.value
        refreshing = nil
    }

    private func runRefresh() async {
        isLoading = true
        defer { isLoading = false }
        repeat {
            refreshAgain = false
            let flush = await WaterQueue.shared.flush()
            await IntervalQueue.shared.flush()
            await CustomWorkoutQueue.shared.flush()
            if case .unauthorized = flush {
                loadError = APIClient.APIError.unauthorized.localizedDescription
                return
            }
            do {
                let fresh = try await APIClient.summary()
                summary = fresh
                fetchedAt = Date()
                SummaryCache.save(fresh, fetchedAt: fetchedAt!)
                loadError = nil
            } catch {
                loadError = Self.message(for: error)
            }
        } while refreshAgain
        // Biblioteca de exercícios em dia, para montar o treino sem internet.
        await CustomWorkoutStore.shared.refreshLibrary()
    }

    // MARK: - Água

    func addWater(_ ml: Int) {
        Task {
            pending = await WaterQueue.shared.add(ml: ml)
            await refresh()
        }
    }

    func undo(_ item: WaterItem) {
        Task {
            pending = await WaterQueue.shared.remove(id: item.id, day: item.day)
            await refresh()
        }
    }

    var water: WaterToday {
        let today = AthleteDay.key()
        let server = summary?.water
        let sameDay = server?.date == today
        let removed = Set(pending.filter { $0.kind == .remove }.map(\.id))

        var byId: [String: WaterItem] = [:]
        if sameDay, let server {
            for e in server.entries {
                let at = ISODate.parse(e.at) ?? Date()
                byId[e.id] = WaterItem(id: e.id, ml: e.ml, at: at, day: today, pending: false)
            }
        }
        for op in pending where op.kind == .add && op.day == today {
            byId[op.id] = WaterItem(id: op.id, ml: Double(op.ml), at: op.at, day: op.day, pending: true)
        }
        let items = byId.values.filter { !removed.contains($0.id) }.sorted { $0.at > $1.at }
        let appMl = items.reduce(0) { $0 + $1.ml }
        let healthMl = sameDay ? server?.healthMl : nil
        // Como no servidor: o maior entre o app e o Saúde, nunca a soma (lib/water.ts).
        let total = max(appMl, healthMl ?? 0)
        return WaterToday(
            items: items,
            totalMl: total,
            goalMl: server?.goalMl ?? 3000,
            healthMl: healthMl,
            reason: sameDay ? server?.reason : nil,
            alert: sameDay ? server?.alert : nil,
            pendingCount: pending.count
        )
    }

    // MARK: - Recuperação ativa

    /// Registro enviando agora (os botões esperam a resposta).
    private(set) var isSavingRecovery = false

    /// Registra minutos de recuperação ativa. Precisa de internet: sem ela, avisa.
    func addRecovery(min: Int, kind: String) async -> Bool {
        isSavingRecovery = true
        defer { isSavingRecovery = false }
        do {
            try await APIClient.addRecovery(id: UUID().uuidString, min: min, kind: kind)
            await refresh()
            return true
        } catch {
            notice = "Não deu para registrar a recuperação: \(Self.message(for: error))"
            return false
        }
    }

    func removeRecovery(id: String) async {
        isSavingRecovery = true
        defer { isSavingRecovery = false }
        do {
            try await APIClient.removeRecovery(id: id)
            await refresh()
        } catch {
            notice = "Não deu para apagar o registro: \(Self.message(for: error))"
        }
    }

    // MARK: - Chamado pela fila e pela rede

    func setPending(_ ops: [WaterOp]) {
        pending = ops
    }

    func report(_ message: String) {
        notice = message
    }

    func setOnline(_ online: Bool) {
        isOnline = online
    }

    /// Ao desconectar: apaga o resumo guardado e a fila.
    func clear() async {
        await WaterQueue.shared.clear()
        SummaryCache.clear()
        summary = nil
        fetchedAt = nil
        pending = []
        loadError = nil
    }

    private static func message(for error: Error) -> String {
        if let url = error as? URLError {
            switch url.code {
            case .notConnectedToInternet, .networkConnectionLost, .dataNotAllowed:
                return "Sem internet."
            case .cannotConnectToHost, .cannotFindHost, .timedOut:
                return "Não deu para falar com o servidor do Prime Atleta."
            default: break
            }
        }
        if error is DecodingError {
            return "O servidor respondeu num formato que este app não entende. Atualize o app pelo Xcode."
        }
        return error.localizedDescription
    }
}
