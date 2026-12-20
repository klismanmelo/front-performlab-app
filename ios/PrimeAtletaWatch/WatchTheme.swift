import SwiftUI

/// Cores do Prime Atleta no relógio (as mesmas do iPhone e do site).
extension Color {
    static let brand = Color(hex: 0xC6F135)
    static let onBrand = Color(hex: 0x1A2008)
    static let card = Color(hex: 0x161B22)
    static let inkMuted = Color(hex: 0x9AA4B2)
    static let warn = Color(hex: 0xF2A93B)
    static let bad = Color(hex: 0xF0605A)
    /// Descanso do intervalado.
    static let rest = Color(hex: 0x4FB3F6)
    /// Estágios do sono.
    static let sleepDeep = Color(hex: 0x6C5CE7)
    static let sleepCore = Color(hex: 0x4FB3F6)
    static let sleepREM = Color(hex: 0x34D399)
    static let sleepAwake = Color(hex: 0xF2A93B)

    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }

    static func tone(_ tone: SleepNight.Tone) -> Color {
        switch tone {
        case .good: return .brand
        case .warn: return .warn
        case .bad: return .bad
        }
    }
}

extension IntervalProtocol {
    /// "10 s" ou "2 min"
    static func secondsLabel(_ sec: Int) -> String {
        sec >= 60 && sec % 60 == 0 ? "\(sec / 60) min" : "\(sec) s"
    }
}
