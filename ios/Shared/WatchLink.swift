import Foundation

/// O que o Watch e o iPhone trocam pelo WatchConnectivity.
///
/// O Watch manda cada treino intervalado com `transferUserInfo`: o sistema
/// guarda a entrega na fila do relógio e entrega quando o iPhone estiver por
/// perto, mesmo dias depois e mesmo com o app do iPhone fechado (o iOS acorda
/// o app para receber). O iPhone põe o treino na mesma fila do timer dele
/// (`IntervalQueue`), que envia ao servidor com o id gerado no Watch: chegar
/// duas vezes não duplica nem no iPhone nem no servidor.
enum WatchLink {
    /// Chave do treino intervalado (JSON de `IntervalRecord`).
    static let intervalKey = "intervalo"

    static func userInfo(for record: IntervalRecord) -> [String: Any]? {
        guard let data = try? encoder.encode(record) else { return nil }
        return [intervalKey: data]
    }

    static func record(from userInfo: [String: Any]) -> IntervalRecord? {
        guard let data = userInfo[intervalKey] as? Data else { return nil }
        return try? decoder.decode(IntervalRecord.self, from: data)
    }

    private static let encoder: JSONEncoder = {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        return e
    }()

    private static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }()
}
