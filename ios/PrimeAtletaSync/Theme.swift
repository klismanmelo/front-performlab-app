import SwiftUI

/// Cores e peças visuais do Prime Atleta (as mesmas do site, tema escuro:
/// app/globals.css e a logo em public/logo).
extension Color {
    /// Verde-limão do Prime Atleta.
    static let brand = Color(hex: 0xC6F135)
    /// Texto sobre o verde-limão.
    static let onBrand = Color(hex: 0x1A2008)
    /// Fundo das telas (o mesmo da logo).
    static let canvas = Color(hex: 0x0D1117)
    /// Fundo dos cartões.
    static let card = Color(hex: 0x161B22)
    /// Fundo de itens dentro dos cartões.
    static let cardRaised = Color(hex: 0x1F252E)
    static let ink = Color(hex: 0xF4F6F8)
    static let inkMuted = Color(hex: 0x9AA4B2)
    static let warn = Color(hex: 0xF2A93B)
    static let bad = Color(hex: 0xF0605A)
    static let football = Color(hex: 0x5B8DEF)
    static let water = Color(hex: 0x4FB3F6)
    /// Recuperação ativa (yoga, alongamento, mobilidade).
    static let recovery = Color(hex: 0x34D399)

    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255
        )
    }

    /// Tons que o servidor manda: good/great/success = verde, warn/warning = laranja,
    /// bad = vermelho, o resto (muted) = cinza.
    static func tone(_ tone: String?) -> Color {
        switch tone {
        case "good", "great", "success": return .brand
        case "warn", "warning": return .warn
        case "bad": return .bad
        default: return .inkMuted
        }
    }
}

/// Cartão padrão das telas.
struct CardStyle: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.06))
            )
    }
}

extension View {
    func card() -> some View { modifier(CardStyle()) }
}

/// Título pequeno em caixa alta no topo dos cartões.
struct CardTitle: View {
    let text: String
    var systemImage: String?

    var body: some View {
        HStack(spacing: 6) {
            if let systemImage {
                Image(systemName: systemImage)
            }
            Text(text.uppercased())
        }
        .font(.caption.weight(.semibold))
        .tracking(0.8)
        .foregroundStyle(Color.inkMuted)
    }
}

/// Logo "Prime Atleta" (P com raio + nome).
struct Wordmark: View {
    var height: CGFloat = 32

    var body: some View {
        Image("Wordmark")
            .resizable()
            .scaledToFit()
            .frame(height: height)
            .accessibilityLabel("Prime Atleta")
    }
}

/// Fundo escuro das telas com lista (Form/List).
extension View {
    func canvasBackground() -> some View {
        scrollContentBackground(.hidden)
            .background(Color.canvas.ignoresSafeArea())
    }
}
