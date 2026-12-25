import SwiftUI
import UIKit

/// Cores e peças visuais do Prime Atleta (as mesmas do site, tema escuro:
/// app/globals.css e a logo em public/logo).
extension Color {
    /// Verde-limão do Prime Atleta.
    static let brand = Color(hex: 0xC6F135)
    /// Texto sobre o verde-limão.
    static let onBrand = Color(hex: 0x1A2008)
    /// Fundo das telas (o mesmo da logo).
    static let canvas = Color(hex: 0x0B0F10)
    /// Fundo dos cartões.
    static let card = Color(hex: 0x131918)
    /// Fundo de itens dentro dos cartões.
    static let cardRaised = Color(hex: 0x1C2423)
    static let ink = Color(hex: 0xF4F7F5)
    static let inkMuted = Color(hex: 0xA3AEAA)
    /// Estado bom ou meta batida. O verde-limão fica para a marca.
    static let success = Color(hex: 0x3DD68C)
    static let warn = Color(hex: 0xFFB020)
    static let bad = Color(hex: 0xF4525A)
    /// Informação e descanso.
    static let info = Color(hex: 0x7DB3FF)
    static let football = Color(hex: 0x5B7CFA)
    /// Corrida e outros treinos de fôlego.
    static let run = Color(hex: 0xFF8A65)
    static let water = Color(hex: 0x4CC9F0)
    /// Recuperação ativa (yoga, alongamento, mobilidade).
    static let recovery = Color(hex: 0xF49AC1)
    /// Estágios do sono (os mesmos --sleep-* do site).
    static let sleepDeep = Color(hex: 0x6A4FE0)
    static let sleepLight = Color(hex: 0xD9CCFF)
    static let sleepRem = Color(hex: 0xA184FA)
    static let sleepAwake = Color(hex: 0xFF8A65)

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
        case "good", "great", "success": return .success
        case "warn", "warning": return .warn
        case "bad": return .bad
        default: return .inkMuted
        }
    }
}

/// Cantos, iguais aos do site (--radius-* em app/globals.css).
enum Radius {
    /// Botões, campos e blocos dentro dos cartões.
    static let control: CGFloat = 12
    static let card: CGFloat = 18
}

/// Space Grotesk, a fonte da marca, em títulos e números. O texto corrido usa a
/// fonte do sistema. Os arquivos ficam em Fonts/ e no UIAppFonts do Info.plist.
extension Font {
    /// Título: acompanha o tamanho de texto escolhido no iPhone.
    static func display(_ style: TextStyle, _ weight: Weight = .bold) -> Font {
        let size: CGFloat
        switch style {
        case .largeTitle: size = 34
        case .title: size = 28
        case .title2: size = 22
        case .title3: size = 20
        default: size = 17
        }
        return .custom(displayName(weight), size: size, relativeTo: style)
    }

    /// Número em destaque: tamanho fixo e algarismos da mesma largura.
    static func metric(_ size: CGFloat, _ weight: Weight = .bold) -> Font {
        .custom(displayName(weight), fixedSize: size).monospacedDigit()
    }

    private static func displayName(_ weight: Weight) -> String {
        switch weight {
        case .medium: return "SpaceGrotesk-Medium"
        case .semibold: return "SpaceGrotesk-SemiBold"
        default: return "SpaceGrotesk-Bold"
        }
    }
}

/// Títulos do topo das telas com a fonte da marca (o SwiftUI não tem ajuste para isso).
enum NavigationBarStyle {
    @MainActor
    static func apply() {
        let ink = UIColor(Color.ink)
        let bar = UINavigationBar.appearance()
        if let large = UIFont(name: "SpaceGrotesk-Bold", size: 34) {
            bar.largeTitleTextAttributes = [.font: large, .foregroundColor: ink]
        }
        if let small = UIFont(name: "SpaceGrotesk-SemiBold", size: 17) {
            bar.titleTextAttributes = [.font: small, .foregroundColor: ink]
        }
    }
}

/// Cartão padrão das telas.
struct CardStyle: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.card, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.06))
            )
    }
}

extension View {
    func card() -> some View { modifier(CardStyle()) }
}

/// Logo "Prime Atleta" (A′ + nome).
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
