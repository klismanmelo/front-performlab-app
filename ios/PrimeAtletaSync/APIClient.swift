import Foundation

/// Conversa com o Prime Atleta, sempre com `Authorization: Bearer <token do aparelho>`:
/// - /api/health/import: confere o token e envia o Apple Health;
/// - /api/mobile/summary: o resumo da tela Hoje (só leitura);
/// - /api/mobile/water: registra e desfaz copos de água;
/// - /api/mobile/active-recovery: registra e desfaz minutos de recuperação ativa;
/// - /api/mobile/intervals: envia os treinos intervalados feitos no timer;
/// - /api/mobile/exercises: a biblioteca de exercícios e os treinos prontos, guardados no iPhone;
/// - /api/mobile/workouts: envia os treinos personalizados.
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
        /// O servidor recusou o pedido de vez (dados inválidos): não adianta repetir.
        case rejected(String)

        var errorDescription: String? {
            switch self {
            case .notConnected: return "O app ainda não está conectado ao Prime Atleta."
            case .unauthorized: return "O código não vale mais. Conecte o iPhone de novo na tela Atleta."
            case .server(let message), .rejected(let message): return message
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

    /// Resumo da tela Hoje.
    static func summary() async throws -> MobileSummary {
        var request = try authorized("api/mobile/summary")
        request.timeoutInterval = 20
        return try await send(request)
    }

    private struct WaterBody: Encodable {
        let id: String
        let ml: Int
        let at: String
    }

    private struct Ignored: Decodable {}

    /// Registra um copo. Reenviar o mesmo `id` não duplica no servidor.
    static func addWater(id: String, ml: Int, at: Date) async throws {
        var request = try authorized("api/mobile/water")
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(WaterBody(id: id, ml: ml, at: ISODate.format(at)))
        request.timeoutInterval = 15
        let _: Ignored = try await send(request)
    }

    /// Desfaz um copo do dia `day` ("YYYY-MM-DD"). Id que não existe não faz nada.
    static func removeWater(id: String, day: String) async throws {
        var request = try authorized("api/mobile/water", query: [
            URLQueryItem(name: "id", value: id),
            URLQueryItem(name: "dia", value: day),
        ])
        request.httpMethod = "DELETE"
        request.timeoutInterval = 15
        let _: Ignored = try await send(request)
    }

    private struct RecoveryBody: Encodable {
        let id: String
        let min: Int
        /// "mobilidade" | "alongamento" | "yoga" | "respiracao"
        let kind: String
    }

    /// Registra minutos de recuperação ativa hoje. Reenviar o mesmo `id` não duplica.
    static func addRecovery(id: String, min: Int, kind: String) async throws {
        var request = try authorized("api/mobile/active-recovery")
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(RecoveryBody(id: id, min: min, kind: kind))
        request.timeoutInterval = 15
        let _: Ignored = try await send(request)
    }

    /// Apaga um registro de recuperação de hoje. Id que não existe não faz nada.
    static func removeRecovery(id: String) async throws {
        var request = try authorized("api/mobile/active-recovery", query: [URLQueryItem(name: "id", value: id)])
        request.httpMethod = "DELETE"
        request.timeoutInterval = 15
        let _: Ignored = try await send(request)
    }

    private struct IntervalBody: Encodable {
        let id: String
        let `protocol`: String
        let startedAt: String
        let endedAt: String
        let work: [IntervalWork]
        let rounds: Int
        let rpe: Int?
        let notes: String?
    }

    /// Registra um treino intervalado do timer. Reenviar o mesmo `id` não duplica.
    static func addInterval(_ r: IntervalRecord) async throws {
        var request = try authorized("api/mobile/intervals")
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(IntervalBody(
            id: r.id,
            protocol: r.protocolSlug,
            startedAt: ISODate.format(r.startedAt),
            endedAt: ISODate.format(r.endedAt),
            work: r.work,
            rounds: r.rounds,
            rpe: r.rpe,
            notes: r.notes
        ))
        request.timeoutInterval = 20
        let _: Ignored = try await send(request)
    }

    struct LibraryResponse: Decodable {
        let exercises: [LibraryExercise]
        /// Nil num servidor antigo.
        let workouts: [SavedWorkout]?
    }

    /// Biblioteca de exercícios com os valores da última vez e os treinos prontos.
    static func library() async throws -> LibraryResponse {
        var request = try authorized("api/mobile/exercises")
        request.timeoutInterval = 20
        return try await send(request)
    }

    /// Registra um treino personalizado. Reenviar o mesmo `id` não duplica.
    static func addWorkout(_ record: CustomWorkoutRecord) async throws {
        var request = try authorized("api/mobile/workouts")
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .custom { date, target in
            var container = target.singleValueContainer()
            try container.encode(ISODate.format(date))
        }
        request.httpBody = try encoder.encode(record)
        request.timeoutInterval = 20
        let _: Ignored = try await send(request)
    }

    private static func authorized(_ path: String, query: [URLQueryItem] = []) throws -> URLRequest {
        guard let server = Settings.serverURL, let token = Settings.token else { throw APIError.notConnected }
        var url = server.appending(path: path)
        if !query.isEmpty { url.append(queryItems: query) }
        var request = URLRequest(url: url)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.cachePolicy = .reloadIgnoringLocalCacheData
        return request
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
            if status == 400 || status == 422 {
                throw APIError.rejected(message ?? "O servidor recusou o registro.")
            }
            if status == 404 {
                throw APIError.server("O servidor ainda não tem esta função. Atualize o Prime Atleta (site) e tente de novo.")
            }
            throw APIError.server(message ?? "O servidor respondeu com erro \(status).")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }
}
