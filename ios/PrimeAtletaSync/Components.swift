import SwiftUI

/*
 * Peças do Design System no iPhone, com as mesmas regras do site
 * (página /design-system): o verde-limão é ação e seleção, cada assunto tem a
 * sua cor e estado nunca depende só da cor.
 */

// MARK: - Botões

/// Todo botão com fundo do app. `primary` é a ação principal (uma por cartão),
/// `subject` registra algo de um assunto (água, recuperação) na cor dele.
struct PrimeButtonStyle: ButtonStyle {
    enum Kind {
        case primary
        case secondary
        case dashed
        case subject(Color, text: Color = .ink)
    }

    let kind: Kind
    let compact: Bool

    func makeBody(configuration: Configuration) -> some View {
        PrimeButtonBody(configuration: configuration, kind: kind, compact: compact)
    }
}

extension ButtonStyle where Self == PrimeButtonStyle {
    static func prime(_ kind: PrimeButtonStyle.Kind = .primary, compact: Bool = false) -> PrimeButtonStyle {
        PrimeButtonStyle(kind: kind, compact: compact)
    }
}

private struct PrimeButtonBody: View {
    @Environment(\.isEnabled) private var isEnabled
    let configuration: ButtonStyleConfiguration
    let kind: PrimeButtonStyle.Kind
    let compact: Bool

    private var shape: RoundedRectangle {
        RoundedRectangle(cornerRadius: Radius.control, style: .continuous)
    }

    var body: some View {
        configuration.label
            .font(compact ? .subheadline.weight(.semibold) : .headline)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, minHeight: compact ? 44 : 50)
            .padding(.horizontal, 8)
            .foregroundStyle(foreground)
            .background(fill, in: shape)
            .overlay(shape.strokeBorder(border, style: StrokeStyle(lineWidth: 1, dash: dash)))
            .contentShape(Rectangle())
            .opacity(isEnabled ? 1 : 0.5)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }

    private var foreground: Color {
        switch kind {
        case .primary: return .onBrand
        case .secondary: return .ink
        case .dashed: return .brand
        case .subject(_, let text): return text
        }
    }

    private var fill: Color {
        switch kind {
        case .primary: return .brand
        case .secondary: return .cardRaised
        case .dashed: return .clear
        case .subject(let color, _): return color.opacity(0.12)
        }
    }

    private var border: Color {
        switch kind {
        case .primary: return .clear
        case .secondary: return .white.opacity(0.08)
        case .dashed: return .brand.opacity(0.5)
        case .subject(let color, _): return color.opacity(0.3)
        }
    }

    private var dash: [CGFloat] {
        if case .dashed = kind { return [6, 4] }
        return []
    }
}

// MARK: - Títulos

/// Título do cartão. O ícone leva a cor do assunto quando ele tem uma.
struct CardTitle: View {
    let text: String
    var systemImage: String?
    var iconColor: Color = .inkMuted

    var body: some View {
        HStack(spacing: 8) {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.subheadline)
                    .foregroundStyle(iconColor)
            }
            Text(text)
                .font(.display(.headline))
                .foregroundStyle(Color.ink)
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

/// Assunto em caixa alta, só quando logo abaixo vem uma manchete.
struct Eyebrow: View {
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
        .tracking(1)
        .foregroundStyle(Color.inkMuted)
    }
}

// MARK: - Blocos

extension View {
    /// Bloco mais claro dentro de um cartão.
    func raised(padding: CGFloat = 12) -> some View {
        self
            .padding(padding)
            .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
    }
}

/// Recado dentro da tela: o ícone acompanha a cor, para o estado não depender só dela.
struct Notice: View {
    let text: String
    let systemImage: String
    var color: Color = .inkMuted
    var onClose: (() -> Void)?

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: systemImage)
                .foregroundStyle(color)
            Text(text)
                .foregroundStyle(Color.ink)
                .frame(maxWidth: .infinity, alignment: .leading)
            if let onClose {
                Button(action: onClose) {
                    Image(systemName: "xmark")
                        .foregroundStyle(Color.inkMuted)
                        .contentShape(Rectangle().inset(by: -14))
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Fechar aviso")
            }
        }
        .font(.footnote)
        .raised()
    }
}

/// Parte da tela ainda sem dados: o que falta e, quando dá, a ação que resolve.
struct EmptyState: View {
    let systemImage: String
    let title: String
    var message: String?

    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: systemImage)
                .font(.title3)
                .foregroundStyle(Color.inkMuted)
                .frame(width: 44, height: 44)
                .background(Color.cardRaised, in: Circle())
            Text(title)
                .font(.display(.headline))
                .foregroundStyle(Color.ink)
            if let message {
                Text(message)
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
            }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
    }
}

// MARK: - Metas

/// Valor contra a meta e a barra na cor do assunto. Batida, tudo vira sucesso.
struct GoalProgress: View {
    let value: String
    let goal: String
    let progress: Double
    let reached: Bool
    let color: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(value)
                    .font(.metric(34))
                    .foregroundStyle(reached ? Color.success : Color.ink)
                Text(goal)
                    .font(.subheadline)
                    .foregroundStyle(Color.inkMuted)
                Spacer()
                if reached {
                    Label("Meta batida", systemImage: "checkmark.seal.fill")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(Color.success)
                }
            }
            ProgressBar(progress: progress, color: reached ? .success : color)
        }
    }
}

// MARK: - Esforço

/// Escala de esforço de 1 a 10, igual no intervalado e no treino personalizado.
struct RPEScale: View {
    let value: Int?
    let onSelect: (Int) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 5), spacing: 8) {
                ForEach(1...10, id: \.self) { n in
                    Button {
                        onSelect(n)
                    } label: {
                        Text("\(n)")
                            .font(.display(.title3))
                            .monospacedDigit()
                    }
                    .buttonStyle(.prime(value == n ? .primary : .secondary))
                    .accessibilityLabel("Esforço \(n) de 10")
                    .accessibilityAddTraits(value == n ? .isSelected : [])
                }
            }
            Text("1 muito leve · 10 máximo. É o que calcula a carga do treino.")
                .font(.caption)
                .foregroundStyle(Color.inkMuted)
        }
    }
}

// MARK: - Atleta

/// As iniciais do atleta, com o mesmo desenho do site.
struct AthleteAvatar: View {
    let name: String

    var body: some View {
        Text(Self.initials(name))
            .font(.custom("SpaceGrotesk-Bold", fixedSize: 14))
            .foregroundStyle(Color.onBrand)
            .frame(width: 36, height: 36)
            .background(Color.brand, in: Circle())
            .frame(width: 44, height: 44)
            .contentShape(Rectangle())
    }

    /// Primeira letra do primeiro e do último nome (ou duas letras do único nome).
    static func initials(_ name: String) -> String {
        let parts = name.split(separator: " ")
        guard let first = parts.first else { return "A" }
        if parts.count > 1, let last = parts.last {
            return (String(first.prefix(1)) + String(last.prefix(1))).uppercased()
        }
        return String(first.prefix(2)).uppercased()
    }
}
