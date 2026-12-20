import Foundation

/// Um treino intervalado feito no timer (do iPhone ou do Apple Watch).
///
/// Fica em `Shared/` porque o Watch monta o mesmo registro e manda para o
/// iPhone, que envia ao servidor pela mesma fila.
struct IntervalRecord: Codable, Identifiable, Hashable {
    /// Id gerado no aparelho (iPhone ou Watch). O servidor usa ele para não duplicar.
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
