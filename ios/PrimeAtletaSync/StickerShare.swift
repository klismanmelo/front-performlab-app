import CoreTransferable
import SwiftUI
import UIKit
import UniformTypeIdentifiers

/*
 * Adesivos de compartilhar (Instagram Stories), os mesmos do site
 * (lib/share/stickers.ts): PNG 1080 de largura com fundo transparente, para
 * colar por cima de uma foto. Desenhados aqui no iPhone, sem internet.
 */

/// O que vai no adesivo.
enum ShareSticker {
    case water(Water)
    case sleep(Sleep)

    struct Water {
        let totalMl: Double
        let goalMl: Double
        /// Maior sensação térmica do dia, quando o calor subiu a meta.
        let apparentC: Double?
        /// "dia de jogo com calor alto"...
        let reason: String?
        let dateLabel: String
    }

    struct Sleep {
        /// "Última noite" ou "Noite de 12/12".
        let label: String
        let minutes: Double
        let targetMinutes: Double
        let efficiency: Double?
        let bedtime: String?
        let wake: String?
        let deep: Double?
        let core: Double?
        let rem: Double?
        let awake: Double?
        let poor: Bool
        let dateLabel: String
    }
}

// MARK: - Botão e folha de compartilhar

/// Ícone de compartilhar no topo de um cartão. Abre a folha com o adesivo.
struct StickerShareButton: View {
    let sticker: () -> ShareSticker
    @State private var current: ShareSticker? = nil

    var body: some View {
        Button {
            current = sticker()
        } label: {
            Image(systemName: "square.and.arrow.up")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Color.inkMuted)
                .frame(width: 32, height: 32)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Compartilhar")
        .sheet(isPresented: Binding(get: { current != nil }, set: { if !$0 { current = nil } })) {
            if let current {
                StickerShareSheet(sticker: current)
                    .presentationDetents([.medium, .large])
                    .presentationBackground(Color.canvas)
            }
        }
    }
}

/// PNG com transparência para a folha de compartilhar do iOS.
struct StickerPNG: Transferable {
    let data: Data

    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .png) { $0.data }
            .suggestedFileName("prime-atleta.png")
    }
}

private struct StickerShareSheet: View {
    let sticker: ShareSticker
    @Environment(\.dismiss) private var dismiss
    @State private var backdrop = false
    @State private var image: UIImage? = nil
    @State private var png: Data? = nil
    @State private var copied = 0

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                preview
                Toggle("Cartão escuro atrás (lê melhor em fotos claras)", isOn: $backdrop)
                    .font(.subheadline)
                    .foregroundStyle(Color.ink)
                    .tint(Color.brand)

                if let png, let image {
                    ShareLink(
                        item: StickerPNG(data: png),
                        preview: SharePreview("Adesivo Prime Atleta", image: Image(uiImage: image))
                    ) {
                        Label("Compartilhar", systemImage: "square.and.arrow.up")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(Color.brand, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                            .foregroundStyle(Color.onBrand)
                    }
                    .buttonStyle(.plain)

                    Button {
                        UIPasteboard.general.setData(png, forPasteboardType: UTType.png.identifier)
                        copied += 1
                    } label: {
                        Label(copied > 0 ? "Copiado! Cole no Stories" : "Copiar adesivo", systemImage: copied > 0 ? "checkmark" : "doc.on.doc")
                            .font(.subheadline.weight(.semibold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .background(Color.cardRaised, in: RoundedRectangle(cornerRadius: Radius.control, style: .continuous))
                            .foregroundStyle(Color.ink)
                    }
                    .buttonStyle(.plain)
                    .sensoryFeedback(.success, trigger: copied)
                }

                Text("No Instagram, abra o Stories com uma foto e cole o adesivo (ou escolha o PNG em Compartilhar).")
                    .font(.caption)
                    .foregroundStyle(Color.inkMuted)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Spacer(minLength: 0)
            }
            .padding(16)
            .background(Color.canvas.ignoresSafeArea())
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("OK") { dismiss() }
                }
            }
        }
        .task(id: backdrop) { await render() }
    }

    private var title: String {
        switch sticker {
        case .water: return "Compartilhar água"
        case .sleep: return "Compartilhar sono"
        }
    }

    /// O adesivo sobre um xadrez escuro, para ver o que é transparente.
    private var preview: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(
                    LinearGradient(
                        colors: [Color(hex: 0x3A4A5E), Color(hex: 0x8A6F5A)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
            if let image {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFit()
                    .padding(12)
            } else {
                ProgressView()
            }
        }
        .aspectRatio(StickerCanvas.width / StickerCanvas.height, contentMode: .fit)
        .accessibilityLabel("Prévia do adesivo")
    }

    @MainActor
    private func render() {
        let renderer = ImageRenderer(content: StickerCanvas(sticker: sticker, backdrop: backdrop))
        renderer.scale = 1
        renderer.isOpaque = false
        guard let ui = renderer.uiImage else { return }
        image = ui
        png = ui.pngData()
    }
}

// MARK: - Desenho (o mesmo layout de lib/share/stickers.ts)

/// Paleta da marca (a mesma de lib/share/stickers.ts).
private enum Ink {
    static let ink = Color.canvas
    static let paper = Color.ink
    static let lime = Color.brand
    static let water = Color.water
    static let success = Color.success
    static let amber = Color.warn
    static let muted = Color.ink.opacity(0.74)
    static let track = Color.ink.opacity(0.22)
    /// Estágios do sono: as cores do card de Sono.
    static let deep = Color.sleepDeep
    static let core = Color.sleepLight
    static let rem = Color.sleepRem
    static let awake = Color.sleepAwake
}

struct StickerCanvas: View {
    static let width: CGFloat = 1080
    static let height: CGFloat = 440

    let sticker: ShareSticker
    let backdrop: Bool

    private let ringCenter = CGPoint(x: 215, y: 220)
    private let ringRadius: CGFloat = 150
    private let textX: CGFloat = 425
    private var textWidth: CGFloat { Self.width - textX - 40 }

    var body: some View {
        Canvas { ctx, size in
            if backdrop {
                let card = Path(roundedRect: CGRect(x: 8, y: 8, width: size.width - 16, height: size.height - 16), cornerRadius: 64)
                ctx.fill(card, with: .color(Ink.ink.opacity(0.72)))
            } else {
                // Sem cartão, uma sombra suave segura a leitura em fotos claras.
                ctx.addFilter(.shadow(color: .black.opacity(0.45), radius: 11))
            }
            switch sticker {
            case .water(let w): drawWater(&ctx, w)
            case .sleep(let s): drawSleep(&ctx, s)
            }
        }
        .frame(width: Self.width, height: Self.height)
    }

    // MARK: Peças

    private func display(_ size: CGFloat, _ weight: Font.Weight = .bold) -> Font {
        .custom(weight == .medium ? "SpaceGrotesk-Medium" : "SpaceGrotesk-Bold", fixedSize: size)
    }

    private func sans(_ size: CGFloat, _ weight: Font.Weight = .medium) -> Font {
        .system(size: size, weight: weight)
    }

    /// Texto com a linha de base em `baseline` (como o canvas do site).
    @discardableResult
    private func text(_ ctx: inout GraphicsContext, _ text: Text, x: CGFloat, baseline: CGFloat) -> CGFloat {
        let resolved = ctx.resolve(text)
        let size = resolved.measure(in: CGSize(width: 4000, height: 1000))
        ctx.draw(resolved, at: CGPoint(x: x, y: baseline), anchor: .init(x: 0, y: baselineRatio(resolved, size)))
        return size.width
    }

    /// Onde fica a linha de base dentro da caixa do texto (0 = topo, 1 = fundo).
    private func baselineRatio(_ resolved: GraphicsContext.ResolvedText, _ size: CGSize) -> CGFloat {
        guard size.height > 0 else { return 1 }
        return resolved.firstBaseline(in: size) / size.height
    }

    private func width(_ ctx: GraphicsContext, _ text: Text) -> CGFloat {
        ctx.resolve(text).measure(in: CGSize(width: 4000, height: 1000)).width
    }

    /// Diminui a fonte até o texto caber na largura.
    private func fitting(_ ctx: GraphicsContext, _ string: String, weight: Font.Weight, size: CGFloat, min: CGFloat, maxWidth: CGFloat) -> Font {
        var s = size
        while s > min && width(ctx, Text(string).font(sans(s, weight))) > maxWidth { s -= 2 }
        return sans(s, weight)
    }

    private func drawRing(_ ctx: inout GraphicsContext, progress: Double, color: Color) {
        let style = StrokeStyle(lineWidth: 30, lineCap: .round)
        let circle = Path(ellipseIn: CGRect(x: ringCenter.x - ringRadius, y: ringCenter.y - ringRadius, width: ringRadius * 2, height: ringRadius * 2))
        ctx.stroke(circle, with: .color(Ink.track), style: style)
        let p = max(0, min(1, progress))
        guard p > 0 else { return }
        // Do topo, no sentido horário.
        let arc = circle.trimmedPath(from: 0, to: p)
        var turned = ctx
        turned.translateBy(x: ringCenter.x, y: ringCenter.y)
        turned.rotate(by: .degrees(-90))
        turned.translateBy(x: -ringCenter.x, y: -ringCenter.y)
        turned.stroke(arc, with: .color(color), style: style)
    }

    private func drawSymbol(_ ctx: inout GraphicsContext, _ name: String, center: CGPoint, height: CGFloat) {
        var image = ctx.resolve(Image(systemName: name))
        image.shading = .color(Ink.paper)
        let ratio = image.size.height > 0 ? image.size.width / image.size.height : 1
        let w = height * ratio
        ctx.draw(image, in: CGRect(x: center.x - w / 2, y: center.y - height / 2, width: w, height: height))
    }

    /// Assinatura: logo Prime Atleta + data.
    private func drawSignature(_ ctx: inout GraphicsContext, y: CGFloat, dateLabel: String) {
        let logo = ctx.resolve(Image("Wordmark"))
        let h: CGFloat = 46
        let w = logo.size.height > 0 ? h * logo.size.width / logo.size.height : 0
        ctx.draw(logo, in: CGRect(x: textX - 4, y: y - h + 6, width: w, height: h))
        text(&ctx, Text("· \(dateLabel)").font(sans(24)).foregroundColor(Ink.muted).tracking(1), x: textX + w + 10, baseline: y - 4)
    }

    private func liters(_ ml: Double) -> String {
        ((ml / 100).rounded() / 10).formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "pt_BR")))
    }

    private func sleepText(_ minutes: Double) -> String {
        let m = Int(minutes.rounded())
        return "\(m / 60)h\(String(format: "%02d", m % 60))"
    }

    // MARK: Água

    private func drawWater(_ ctx: inout GraphicsContext, _ s: ShareSticker.Water) {
        let reached = s.goalMl > 0 && s.totalMl >= s.goalMl
        let accent = reached ? Ink.success : Ink.water
        drawRing(&ctx, progress: s.goalMl > 0 ? s.totalMl / s.goalMl : 0, color: accent)
        drawSymbol(&ctx, "drop.fill", center: ringCenter, height: 130)

        text(&ctx, Text(reached ? "META DE ÁGUA BATIDA" : "HIDRATAÇÃO DE HOJE").font(sans(30, .semibold)).foregroundColor(accent).tracking(5),
             x: textX, baseline: 118)

        let bigWidth = text(&ctx, Text(liters(s.totalMl)).font(display(150)).foregroundColor(Ink.paper).tracking(-4), x: textX - 6, baseline: 252)
        text(&ctx, Text(reached ? "L" : "/ \(liters(s.goalMl)) L").font(display(56, .medium)).foregroundColor(Ink.muted),
             x: textX + bigWidth + 4, baseline: 252)

        let sub: String
        if reached {
            if let c = s.apparentC {
                sub = "num dia de \(Int(c.rounded())) °C"
            } else if let reason = s.reason {
                sub = "num \(reason)"
            } else {
                sub = "meta de \(liters(s.goalMl)) L"
            }
        } else {
            sub = "faltam \(liters(max(0, s.goalMl - s.totalMl))) L para a meta"
        }
        let subFont = fitting(ctx, sub, weight: .medium, size: 34, min: 24, maxWidth: textWidth)
        text(&ctx, Text(sub).font(subFont).foregroundColor(Ink.paper), x: textX, baseline: 306)

        drawSignature(&ctx, y: 372, dateLabel: s.dateLabel)
    }

    // MARK: Sono

    private func drawSleep(_ ctx: inout GraphicsContext, _ s: ShareSticker.Sleep) {
        let accent = s.poor ? Ink.amber : Ink.lime
        drawRing(&ctx, progress: s.targetMinutes > 0 ? s.minutes / s.targetMinutes : 0, color: accent)
        drawSymbol(&ctx, "moon.fill", center: CGPoint(x: ringCenter.x - 4, y: ringCenter.y + 2), height: 120)

        let label = s.label.uppercased()
        let labelWidth = text(&ctx, Text(label).font(sans(30, .semibold)).foregroundColor(accent).tracking(5), x: textX, baseline: 104)
        if let bed = s.bedtime, let wake = s.wake {
            text(&ctx, Text("  \(bed) → \(wake)").font(sans(28)).foregroundColor(Ink.muted).tracking(1), x: textX + labelWidth, baseline: 104)
        }

        // "7h40": o "h" menor, como unidade.
        let m = Int(s.minutes.rounded())
        var x = textX - 6
        x += text(&ctx, Text("\(m / 60)").font(display(140)).foregroundColor(Ink.paper).tracking(-4), x: x, baseline: 228) + 4
        x += text(&ctx, Text("h").font(display(64, .medium)).foregroundColor(Ink.muted), x: x, baseline: 228) + 6
        if m % 60 > 0 {
            x += text(&ctx, Text(String(format: "%02d", m % 60)).font(display(140)).foregroundColor(Ink.paper).tracking(-4), x: x, baseline: 228) + 6
        }
        if let eff = s.efficiency {
            text(&ctx, Text("\(Int(eff))% eficiência").font(sans(32)).foregroundColor(Ink.muted), x: x + 14, baseline: 226)
        }

        // Barra dos estágios + legenda com profundo e REM.
        let stages: [(String, Double, Color)] = [
            ("Profundo", s.deep ?? 0, Ink.deep),
            ("Leve", s.core ?? 0, Ink.core),
            ("REM", s.rem ?? 0, Ink.rem),
            ("Acordado", s.awake ?? 0, Ink.awake),
        ].filter { $0.1 > 0 }
        let total = stages.reduce(0) { $0 + $1.1 }
        if total > 0 {
            let bar = CGRect(x: textX, y: 258, width: textWidth, height: 18)
            var clipped = ctx
            clipped.clip(to: Path(roundedRect: bar, cornerRadius: 9))
            var bx = bar.minX
            for stage in stages {
                let w = CGFloat(stage.1 / total) * bar.width
                clipped.fill(Path(CGRect(x: bx, y: bar.minY, width: w + 0.5, height: bar.height)), with: .color(stage.2))
                bx += w
            }

            var lx = textX
            for stage in stages where stage.0 == "Profundo" || stage.0 == "REM" {
                ctx.fill(Path(ellipseIn: CGRect(x: lx, y: 304, width: 16, height: 16)), with: .color(stage.2))
                let w = text(&ctx, Text("\(stage.0) \(sleepText(stage.1))").font(sans(28)).foregroundColor(Ink.paper), x: lx + 26, baseline: 322)
                lx += 26 + w + 34
            }
        } else {
            text(&ctx, Text("meta de \(sleepText(s.targetMinutes)) por noite").font(sans(30)).foregroundColor(Ink.muted), x: textX, baseline: 300)
        }

        drawSignature(&ctx, y: 384, dateLabel: s.dateLabel)
    }
}
