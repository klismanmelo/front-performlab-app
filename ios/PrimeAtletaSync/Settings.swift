import Foundation
import Security

/// O que o app guarda no aparelho. O token fica no Keychain; o resto, que não
/// é segredo, no UserDefaults.
enum Settings {
    private static let defaults = UserDefaults.standard

    static var serverURL: URL? {
        get { defaults.string(forKey: "serverURL").flatMap(URL.init(string:)) }
        set { defaults.set(newValue?.absoluteString, forKey: "serverURL") }
    }

    static var athleteName: String? {
        get { defaults.string(forKey: "athleteName") }
        set { defaults.set(newValue, forKey: "athleteName") }
    }

    /// Fim da janela do último envio que deu certo.
    static var lastSuccess: Date? {
        get { defaults.object(forKey: "lastSuccess") as? Date }
        set { defaults.set(newValue, forKey: "lastSuccess") }
    }

    static var lastSummary: String? {
        get { defaults.string(forKey: "lastSummary") }
        set { defaults.set(newValue, forKey: "lastSummary") }
    }

    static var lastError: String? {
        get { defaults.string(forKey: "lastError") }
        set { defaults.set(newValue, forKey: "lastError") }
    }

    static var lastAttempt: Date? {
        get { defaults.object(forKey: "lastAttempt") as? Date }
        set { defaults.set(newValue, forKey: "lastAttempt") }
    }

    static var token: String? {
        get { Keychain.read() }
        set {
            if let newValue { Keychain.save(newValue) } else { Keychain.delete() }
        }
    }

    static var isConnected: Bool { serverURL != nil && token != nil }

    static func disconnect() {
        token = nil
        serverURL = nil
        athleteName = nil
        lastSuccess = nil
        lastSummary = nil
        lastError = nil
        lastAttempt = nil
    }
}

/// Keychain com um único item: o token do aparelho. Acessível depois do
/// primeiro desbloqueio, para funcionar em segundo plano.
private enum Keychain {
    private static let service = "com.primeatleta.sync"
    private static let account = "device-token"

    private static var query: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: service,
         kSecAttrAccount as String: account]
    }

    static func save(_ value: String) {
        delete()
        var item = query
        item[kSecValueData as String] = Data(value.utf8)
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    static func read() -> String? {
        var item = query
        item[kSecReturnData as String] = true
        item[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: AnyObject?
        guard SecItemCopyMatching(item as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func delete() {
        SecItemDelete(query as CFDictionary)
    }
}
