import Foundation

/// Conversa com o Prime Atleta: GET e POST em /api/health/import, sempre com
/// `Authorization: Bearer <token do aparelho>`.
enum APIClient {
    struct VerifyResponse: Decodable {
        let athlete: String
    }

    struct ImportResponse: Decodable {
        let days: Int
        let workouts: Int?
        let from: String?
        let to: String?
    }

    enum APIError: LocalizedError {
        case notConnected
        case server(String)
        case unauthorized

        var errorDescription: String? {
            switch self {
            case .notConnected: return "O app ainda não está conectado ao Prime Atleta."
            case .unauthorized: return "O código não vale mais. Conecte o iPhone de novo na tela Atleta."
            case .server(let message): return message
            }
        }
    }

    private struct ErrorBody: Decodable { let error: String }

    /// Confere o token e devolve o nome do atleta.
    static func verify(server: URL, token: String) async throws -> VerifyResponse {
        var request = URLRequest(url: endpoint(server))
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.timeoutInterval = 20
        return try await send(request)
    }

    static func upload(_ payload: HealthPayload) async throws -> ImportResponse {
        guard let server = Settings.serverURL, let token = Settings.token else { throw APIError.notConnected }
        var request = URLRequest(url: endpoint(server))
        request.httpMethod = "POST"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(payload)
        request.timeoutInterval = 25
        return try await send(request)
    }

    private static func endpoint(_ server: URL) -> URL {
        server.appending(path: "api/health/import")
    }

    private static func send<T: Decodable>(_ request: URLRequest) async throws -> T {
        let (data, response) = try await URLSession.shared.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if status == 401 { throw APIError.unauthorized }
        guard (200..<300).contains(status) else {
            let message = (try? JSONDecoder().decode(ErrorBody.self, from: data))?.error
            throw APIError.server(message ?? "O servidor respondeu com erro \(status).")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }
}
