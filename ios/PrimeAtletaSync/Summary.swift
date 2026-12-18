import Foundation

/// Resposta de GET /api/mobile/summary (lib/services/mobile.ts no servidor).
/// Tudo vem calculado pelo servidor, do mesmo jeito que o Painel do site:
/// o app só mostra. Campos novos no servidor não quebram o app.
struct MobileSummary: Codable {
    let version: Int
    let generatedAt: String
    let date: String
    let dateLabel: String
    let greeting: String
    let readiness: Readiness
    let sleep: Sleep?
    let vitals: Vitals
    let load: Load
    let water: Water
    /// Recuperação ativa da semana (nil num servidor antigo).
    let activeRecovery: ActiveRecovery?
    let game: Game?
    let recent: [Recent]

    struct Readiness: Codable {
        let score: Double?
        /// "hard" | "easy" | "rest", ou nil.
        let level: String?
        let headline: String
        let tip: String?
        let tone: String?
        let reasons: [String]
        let details: [String]
        /// "high" | "medium" | "low"
        let confidence: String
        let needsCheckIn: Bool
        let alerts: [String]
    }

    struct Sleep: Codable {
        let label: String
        let minutes: Double
        let efficiency: Double?
        let bedtime: String?
        let wake: String?
        let poor: Bool
        let avg7: Double?
        let target: Double?
        /// Estágios em minutos (servidor novo; nil quando o relógio não mediu).
        let deep: Double?
        let core: Double?
        let rem: Double?
        let awake: Double?
        let source: String?
        /// "17/12", para o adesivo de compartilhar.
        let shareDate: String?
    }

    struct Vitals: Codable {
        let hrv: Double?
        let hrvNormal: Double?
        let rhr: Double?
        let rhrNormal: Double?
        let lastSync: String?
        /// Quadrinhos do card de Sono, com os textos do site (servidor novo).
        let hrvTitle: String?
        let hrvValue: Double?
        let hrvHint: String?
        let hrvWarn: Bool?
        let rhrToday: Double?
        let rhrHint: String?
        let rhrWarn: Bool?
    }

    struct Load: Codable {
        let acwr: Double?
        let label: String
        let zone: String
        let tone: String
        let acute: Double
        let chronic: Double
        let calibrating: Bool
        let weekDone: Int
        let weekPlanned: Int
        let weeks: [Week]

        struct Week: Codable, Identifiable {
            let week: String
            let total: Double
            var id: String { week }
        }
    }

    struct Water: Codable {
        let date: String
        let totalMl: Double
        let goalMl: Double
        let entries: [WaterEntry]
        let appMl: Double
        let healthMl: Double?
        let reason: String?
        let alert: String?
        let weekDays: Int
        /// Maior sensação térmica de hoje, quando o calor sobe a meta (adesivo).
        let apparentC: Double?
        /// "18/12", para o adesivo de compartilhar.
        let shareDate: String?
    }

    /// Yoga, alongamento, mobilidade e caminhada leve da semana (lib/active-recovery.ts).
    struct ActiveRecovery: Codable {
        let doneMin: Double
        let goalMin: Double
        let missingMin: Double
        let reached: Bool
        /// "+40 min: 2 jogos", ou nil sem extras.
        let reason: String?
        let suggestion: Suggestion?
        let todayItems: [Item]
        let days: [Day]

        struct Suggestion: Codable {
            let key: String
            let text: String
            /// "good" | "info" | "warn"
            let tone: String
        }

        struct Item: Codable, Hashable {
            let label: String
            let min: Double
            /// "watch" | "app" | "manual"
            let source: String
            /// Só nos registros manuais (para apagar).
            let entryId: String?
        }

        struct Day: Codable, Identifiable {
            let date: String
            let day: String
            let min: Double
            var id: String { date }
        }

        var progress: Double { goalMin > 0 ? min(doneMin / goalMin, 1) : 0 }
    }

    struct Game: Codable {
        let title: String
        let kickoffLabel: String
        let isToday: Bool
        let registered: Bool
        let verdict: Verdict?

        struct Verdict: Codable {
            let label: String
            let tone: String
            let message: String
            let warnings: [String]
        }
    }

    struct Recent: Codable, Identifiable {
        let id: String
        let date: String
        let title: String
        /// GYM | FOOTBALL | CARDIO | RECOVERY | OTHER
        let kind: String
        let origin: String
        let durationMin: Double?
        let rpe: Double?
        let rpeEstimated: Bool
        let watch: String?
    }
}

/// Um copo registrado (no site ou no app).
struct WaterEntry: Codable, Identifiable, Hashable {
    let id: String
    let ml: Double
    /// ISO 8601.
    let at: String
}

/// Último resumo baixado, guardado no iPhone para abrir sem internet.
enum SummaryCache {
    private struct Stored: Codable {
        let fetchedAt: Date
        let summary: MobileSummary
    }

    private static var url: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appending(path: "resumo.json")
    }

    static func load() -> (summary: MobileSummary, fetchedAt: Date)? {
        guard let data = try? Data(contentsOf: url),
              let stored = try? JSONDecoder().decode(Stored.self, from: data) else { return nil }
        return (stored.summary, stored.fetchedAt)
    }

    static func save(_ summary: MobileSummary, fetchedAt: Date) {
        guard let data = try? JSONEncoder().encode(Stored(fetchedAt: fetchedAt, summary: summary)) else { return }
        try? data.write(to: url, options: .atomic)
    }

    static func clear() {
        try? FileManager.default.removeItem(at: url)
    }
}

/// Dia "YYYY-MM-DD" no fuso do Prime Atleta (o servidor usa America/Sao_Paulo
/// para decidir em que dia cai a água: lib/dates.ts).
enum AthleteDay {
    static let timeZone = TimeZone(identifier: "America/Sao_Paulo") ?? .current

    private static let formatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian)
        f.timeZone = timeZone
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    static func key(_ date: Date = Date()) -> String {
        formatter.string(from: date)
    }
}

/// Instantes ISO 8601 como o servidor manda ("2026-12-17T10:00:00.000Z").
enum ISODate {
    private static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    private static let plain = ISO8601DateFormatter()

    static func parse(_ text: String) -> Date? {
        withFraction.date(from: text) ?? plain.date(from: text)
    }

    static func format(_ date: Date) -> String {
        withFraction.string(from: date)
    }
}
