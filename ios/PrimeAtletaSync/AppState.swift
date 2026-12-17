import Foundation
import Observation

/// Estado mostrado na tela. Lê e grava pelo `Settings`.
@MainActor
@Observable
final class AppState {
    static let shared = AppState()

    private(set) var isConnected = Settings.isConnected
    private(set) var serverText = Settings.serverURL?.absoluteString ?? ""
    private(set) var athleteName = Settings.athleteName
    private(set) var lastSuccess = Settings.lastSuccess
    private(set) var lastSummary = Settings.lastSummary
    private(set) var lastError = Settings.lastError
    private(set) var isSyncing = false
    private(set) var isConnecting = false
    var connectError: String?

    func reload() {
        isConnected = Settings.isConnected
        serverText = Settings.serverURL?.absoluteString ?? ""
        athleteName = Settings.athleteName
        lastSuccess = Settings.lastSuccess
        lastSummary = Settings.lastSummary
        lastError = Settings.lastError
    }

    func setSyncing(_ value: Bool) {
        isSyncing = value
    }

    /// Link "Abrir no app" da tela Atleta:
    /// primeatleta-sync://conectar?servidor=https%3A%2F%2F...&token=pas_...
    func handlePairingURL(_ url: URL) async {
        guard url.scheme == "primeatleta-sync",
              let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
              let server = items.first(where: { $0.name == "servidor" })?.value,
              let token = items.first(where: { $0.name == "token" })?.value
        else { return }
        await connect(server: server, token: token)
    }

    /// Confere o código com o servidor, guarda, pede acesso ao Saúde e faz o primeiro envio.
    func connect(server rawServer: String, token rawToken: String) async {
        connectError = nil
        let token = rawToken.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let server = Self.normalizedServer(rawServer) else {
            connectError = "Endereço inválido. Use o endereço que aparece no navegador, por exemplo https://primeatleta.vercel.app."
            return
        }
        guard !token.isEmpty else {
            connectError = "Cole o código que aparece na tela Atleta."
            return
        }

        isConnecting = true
        defer { isConnecting = false }
        do {
            let verified = try await APIClient.verify(server: server, token: token)
            Settings.serverURL = server
            Settings.token = token
            Settings.athleteName = verified.athlete
            Settings.lastSuccess = nil
            Settings.lastError = nil
            Settings.lastAttempt = nil
            reload()
        } catch {
            connectError = error.localizedDescription
            return
        }

        Task { await HomeStore.shared.refresh() }
        await requestHealthAccess()
        await SyncEngine.shared.sync(.full)
    }

    func requestHealthAccess() async {
        do {
            try await HealthReader.shared.requestAuthorization()
            HealthObservers.shared.start()
        } catch {
            connectError = "Não deu para pedir acesso ao Saúde: \(error.localizedDescription)"
        }
    }

    func disconnect() {
        Settings.disconnect()
        reload()
    }

    /// Aceita "primeatleta.vercel.app", "192.168.0.10:3000" ou o endereço completo.
    static func normalizedServer(_ text: String) -> URL? {
        var value = text.trimmingCharacters(in: .whitespacesAndNewlines)
        while value.hasSuffix("/") { value.removeLast() }
        guard !value.isEmpty else { return nil }
        if !value.contains("://") {
            // IP da rede local (servidor rodando no Mac) costuma ser http; o resto, https.
            let isLocal = value.first?.isNumber == true || value.hasPrefix("localhost") || value.contains(".local")
            value = (isLocal ? "http://" : "https://") + value
        }
        guard let url = URL(string: value), url.host() != nil else { return nil }
        return url
    }
}
