import Foundation

/// Treino intervalado com timer (ex.: resistência vai e volta 10 m).
///
/// Cópia de `lib/intervals.ts` do site: fica no app para o timer funcionar
/// sem internet. O mesmo arquivo é usado pelo iPhone e pelo Apple Watch
/// (pasta `Shared/`): um protocolo novo aqui aparece nos dois. Mudou um protocolo lá? Mude aqui também (o `slug` é o que o
/// servidor usa para saber qual treino foi).
///
/// Um round é a sequência de blocos (corre X s, descansa Y s). O descanso do
/// último bloco do último round não existe: o treino acaba no último tiro.
struct IntervalProtocol: Identifiable, Hashable {
    struct Block: Hashable {
        let workSec: Int
        let restSec: Int
    }

    let slug: String
    let name: String
    let drill: String
    let rounds: Int
    let blocks: [Block]
    /// Contagem antes do primeiro tiro, para chegar no cone.
    let prepSec: Int

    var id: String { slug }

    static let all: [IntervalProtocol] = [
        IntervalProtocol(
            slug: "vai-e-volta-10m",
            name: "Resistência · vai e volta 10 m",
            drill: "Corra o mais rápido que puder até o cone a 10 m, toque na barra e volte. Repita até o fim do tempo.",
            rounds: 6,
            blocks: [
                Block(workSec: 10, restSec: 10),
                Block(workSec: 20, restSec: 20),
                Block(workSec: 30, restSec: 120),
            ],
            prepSec: 10
        ),
    ]

    static func find(_ slug: String) -> IntervalProtocol? {
        all.first { $0.slug == slug }
    }

    /// "10/10 · 20/20 · 30/120"
    var blocksLabel: String {
        blocks.map { "\($0.workSec)/\($0.restSec)" }.joined(separator: " · ")
    }

    // MARK: - Linha do tempo

    struct Phase: Hashable {
        enum Kind { case prep, work, rest }
        let kind: Kind
        /// Round (1…rounds); 0 na preparação.
        let round: Int
        /// Bloco dentro do round.
        let block: Int
        /// Início e duração em segundos desde o "Começar".
        let start: Double
        let duration: Double

        var end: Double { start + duration }
    }

    /// Todas as fases do treino, em ordem.
    var timeline: [Phase] {
        var phases: [Phase] = []
        var t = 0.0
        if prepSec > 0 {
            phases.append(Phase(kind: .prep, round: 0, block: 0, start: 0, duration: Double(prepSec)))
            t = Double(prepSec)
        }
        for round in 1...max(rounds, 1) {
            for (index, b) in blocks.enumerated() {
                phases.append(Phase(kind: .work, round: round, block: index, start: t, duration: Double(b.workSec)))
                t += Double(b.workSec)
                let last = round == rounds && index == blocks.count - 1
                if !last && b.restSec > 0 {
                    phases.append(Phase(kind: .rest, round: round, block: index, start: t, duration: Double(b.restSec)))
                    t += Double(b.restSec)
                }
            }
        }
        return phases
    }

    /// Duração total em segundos (com a preparação).
    var totalSec: Double { timeline.last?.end ?? 0 }

    struct PhaseState {
        let index: Int
        let phase: Phase
        let remaining: Double
        let done: Bool
    }

    /// Fase em andamento depois de `elapsed` segundos.
    static func phase(at elapsed: Double, in timeline: [Phase]) -> PhaseState {
        for (i, ph) in timeline.enumerated() where elapsed < ph.end {
            return PhaseState(index: i, phase: ph, remaining: ph.end - max(elapsed, ph.start), done: false)
        }
        let i = timeline.count - 1
        return PhaseState(index: i, phase: timeline[i], remaining: 0, done: true)
    }

    /// Tiros feitos até `elapsed`: os completos com a duração cheia e o que
    /// estava em andamento com o que deu tempo de correr.
    static func workDone(at elapsed: Double, in timeline: [Phase]) -> [IntervalWork] {
        timeline.compactMap { ph in
            guard ph.kind == .work, elapsed > ph.start else { return nil }
            let sec = Int(min(ph.duration, (elapsed - ph.start).rounded(.down)))
            return sec > 0 ? IntervalWork(round: ph.round, block: ph.block, workSec: sec) : nil
        }
    }

    /// Rounds completos (todos os tiros do round com a duração cheia).
    func roundsCompleted(_ work: [IntervalWork]) -> Int {
        var done = 0
        for round in 1...max(rounds, 1) {
            let full = blocks.enumerated().allSatisfy { index, b in
                work.contains { $0.round == round && $0.block == index && $0.workSec >= b.workSec }
            }
            guard full else { break }
            done = round
        }
        return done
    }
}

/// Um tiro feito: vira uma série (em segundos) da sessão no Prime Atleta.
struct IntervalWork: Codable, Hashable {
    let round: Int
    let block: Int
    let workSec: Int
}
