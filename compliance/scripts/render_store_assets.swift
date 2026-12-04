#!/usr/bin/env swift
/*
 * PlainPage — Adaptive Reader for Gemini™ — Chrome Web Store 24-bit Visual Asset Renderer
 * Maintainer: PlainPage Universal Contributors
 * License: MIT
 *
 * Renders copyright-clean 24-bit RGB graphics (raw RGB bytes, no alpha) for
 * Chrome Web Store screenshots (1280x800), small promo tile (440x280), and
 * marquee promo tile (1400x560).
 */

import AppKit
import CoreGraphics
import Foundation

// MARK: - Palette

func rgb(_ r: Int, _ g: Int, _ b: Int, _ a: CGFloat = 1.0) -> NSColor {
    NSColor(
        srgbRed: CGFloat(r) / 255.0,
        green: CGFloat(g) / 255.0,
        blue: CGFloat(b) / 255.0,
        alpha: a
    )
}

let cSlate950 = rgb(2, 6, 23)       // #020617
let cSlate900 = rgb(15, 23, 42)     // #0F172A
let cSlate800 = rgb(30, 41, 59)     // #1E293B
let cSlate700 = rgb(51, 65, 85)     // #334155
let cSlate600 = rgb(71, 85, 105)    // #475569
let cSlate500 = rgb(100, 116, 139)  // #64748B
let cSlate300 = rgb(203, 213, 225)  // #CBD5E1
let cSlate200 = rgb(226, 232, 240)  // #E2E8F0
let cSlate100 = rgb(241, 245, 249)  // #F1F5F9
let cSlate50  = rgb(248, 250, 252)  // #F8FAFC
let cWhite    = rgb(255, 255, 255)

let cTeal800  = rgb(17, 94, 89)     // #115E59
let cTeal700  = rgb(15, 118, 110)   // #0F766E
let cTeal500  = rgb(20, 184, 166)   // #14B8A6
let cTeal100  = rgb(204, 251, 241)  // #CCFBF1
let cMint50   = rgb(240, 253, 250)  // #F0FDFA

let cAmber700 = rgb(180, 83, 9)     // #B45309
let cAmber600 = rgb(217, 119, 6)    // #D97706
let cAmber100 = rgb(254, 243, 199)  // #FEF3C7
let cAmber50  = rgb(255, 251, 235)  // #FFFBEB

let cBlue700  = rgb(29, 78, 216)    // #1D4ED8

// MARK: - Canvas & Drawing Helpers

func withCanvas(width: Int, height: Int, outURL: URL, draw: (CGContext) -> Void) throws {
    let bytesPerRow = width * 4
    var buffer = Data(count: bytesPerRow * height)
    guard let space = CGColorSpace(name: CGColorSpace.sRGB) else {
        fatalError("Could not create sRGB color space")
    }
    let bitmapInfo = CGImageAlphaInfo.noneSkipLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue

    buffer.withUnsafeMutableBytes { rawPtr in
        guard let base = rawPtr.baseAddress,
              let ctx = CGContext(
                data: base,
                width: width,
                height: height,
                bitsPerComponent: 8,
                bytesPerRow: bytesPerRow,
                space: space,
                bitmapInfo: bitmapInfo
              )
        else {
            fatalError("Failed to create CGContext")
        }

        ctx.setShouldAntialias(true)
        ctx.setAllowsAntialiasing(true)
        ctx.translateBy(x: 0, y: CGFloat(height))
        ctx.scaleBy(x: 1, y: -1)

        let nsCtx = NSGraphicsContext(cgContext: ctx, flipped: true)
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = nsCtx
        draw(ctx)
        NSGraphicsContext.restoreGraphicsState()
    }

    let pixelCount = width * height
    var rgbOut = Data(count: pixelCount * 3)
    buffer.withUnsafeBytes { srcRaw in
        rgbOut.withUnsafeMutableBytes { dstRaw in
            let src = srcRaw.bindMemory(to: UInt8.self)
            let dst = dstRaw.bindMemory(to: UInt8.self)
            for i in 0..<pixelCount {
                let s = i * 4
                let d = i * 3
                dst[d] = src[s]
                dst[d + 1] = src[s + 1]
                dst[d + 2] = src[s + 2]
            }
        }
    }
    try rgbOut.write(to: outURL)
}

func fillGradient(_ ctx: CGContext, rect: CGRect, start: NSColor, end: NSColor, vertical: Bool = false) {
    guard let space = CGColorSpace(name: CGColorSpace.sRGB),
          let grad = CGGradient(
            colorsSpace: space,
            colors: [start.cgColor, end.cgColor] as CFArray,
            locations: [0.0, 1.0]
          )
    else { return }
    ctx.saveGState()
    ctx.addRect(rect)
    ctx.clip()
    let endPt = vertical ? CGPoint(x: rect.minX, y: rect.maxY) : CGPoint(x: rect.maxX, y: rect.maxY)
    ctx.drawLinearGradient(grad, start: CGPoint(x: rect.minX, y: rect.minY), end: endPt, options: [])
    ctx.restoreGState()
}

func fillRoundedRect(_ ctx: CGContext, rect: CGRect, radius: CGFloat, fill: NSColor, stroke: NSColor? = nil, lineWidth: CGFloat = 1.0) {
    let path = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
    ctx.saveGState()
    ctx.addPath(path)
    ctx.setFillColor(fill.cgColor)
    ctx.fillPath()
    if let s = stroke {
        ctx.addPath(path)
        ctx.setStrokeColor(s.cgColor)
        ctx.setLineWidth(lineWidth)
        ctx.strokePath()
    }
    ctx.restoreGState()
}

func drawText(
    _ text: String,
    in rect: CGRect,
    size: CGFloat,
    weight: NSFont.Weight = .regular,
    color: NSColor = cSlate900,
    align: NSTextAlignment = .left,
    lineSpacing: CGFloat = 4,
    underline: Bool = false
) {
    let para = NSMutableParagraphStyle()
    para.alignment = align
    para.lineBreakMode = .byWordWrapping
    para.lineSpacing = lineSpacing

    var attrs: [NSAttributedString.Key: Any] = [
        .font: NSFont.systemFont(ofSize: size, weight: weight),
        .foregroundColor: color,
        .paragraphStyle: para
    ]
    if underline {
        attrs[.underlineStyle] = NSUnderlineStyle.single.rawValue
    }
    (text as NSString).draw(with: rect, options: [.usesLineFragmentOrigin, .usesFontLeading, .truncatesLastVisibleLine], attributes: attrs)
}

func drawBrandIcon(_ ctx: CGContext, rect: CGRect) {
    let r = rect.width * 0.22
    fillRoundedRect(ctx, rect: rect, radius: r, fill: cTeal700)
    let pageRect = CGRect(
        x: rect.minX + rect.width * 0.26,
        y: rect.minY + rect.height * 0.19,
        width: rect.width * 0.48,
        height: rect.height * 0.62
    )
    fillRoundedRect(ctx, rect: pageRect, radius: rect.width * 0.06, fill: cSlate50)
    for (idx, wFrac) in [0.30, 0.30, 0.21].enumerated() {
        let ly = rect.minY + rect.height * (0.34 + CGFloat(idx) * 0.13)
        let lineRect = CGRect(
            x: rect.minX + rect.width * 0.35,
            y: ly,
            width: rect.width * wFrac,
            height: max(2.0, rect.height * 0.055)
        )
        fillRoundedRect(ctx, rect: lineRect, radius: 1.5, fill: cTeal700)
    }
}

func drawPill(_ ctx: CGContext, text: String, x: CGFloat, y: CGFloat, height: CGFloat = 28, bg: NSColor, fg: NSColor, border: NSColor? = nil, fontSize: CGFloat = 12) -> CGFloat {
    let font = NSFont.systemFont(ofSize: fontSize, weight: .bold)
    let measured = (text as NSString).size(withAttributes: [.font: font])
    let width = measured.width + 24
    let rect = CGRect(x: x, y: y, width: width, height: height)
    fillRoundedRect(ctx, rect: rect, radius: height / 2, fill: bg, stroke: border, lineWidth: 1.0)
    drawText(text, in: CGRect(x: x + 12, y: y + (height - measured.height) / 2 - 1, width: measured.width + 4, height: measured.height + 2), size: fontSize, weight: .bold, color: fg)
    return width
}

func drawHeaderBanner(_ ctx: CGContext, badge: String, title: String, subtitle: String) {
    drawBrandIcon(ctx, rect: CGRect(x: 56, y: 26, width: 52, height: 52))
    _ = drawPill(ctx, text: badge, x: 122, y: 24, height: 24, bg: cTeal100, fg: cTeal800, fontSize: 11)
    drawText(title, in: CGRect(x: 122, y: 50, width: 1080, height: 36), size: 25, weight: .bold, color: cSlate900)
    drawText(subtitle, in: CGRect(x: 56, y: 88, width: 1168, height: 26), size: 15, weight: .regular, color: cSlate600)
}

// MARK: - Screenshot 1: Academic Adaptation

func renderScreenshot1(outURL: URL) throws {
    try withCanvas(width: 1280, height: 800, outURL: outURL) { ctx in
        fillGradient(ctx, rect: CGRect(x: 0, y: 0, width: 1280, height: 800), start: cSlate50, end: cMint50, vertical: true)

        drawHeaderBanner(
            ctx,
            badge: "PLAINPAGE — ADAPTIVE READER FOR GEMINI™",
            title: "Adapt Dense Academic Literature to Your Reading Level & Background",
            subtitle: "Converts complex prose in place while keeping links, inline citations, math equations, code blocks, and ads untouched."
        )

        // Browser Address Bar Mockup
        fillRoundedRect(ctx, rect: CGRect(x: 56, y: 124, width: 1168, height: 48), radius: 10, fill: cWhite, stroke: cSlate300)
        fillRoundedRect(ctx, rect: CGRect(x: 72, y: 133, width: 690, height: 30), radius: 15, fill: cSlate100)
        drawText("https://arxiv.org/html/2501.04192v1  —  Journal Research Article", in: CGRect(x: 88, y: 139, width: 660, height: 20), size: 13, weight: .medium, color: cSlate700)
        _ = drawPill(ctx, text: "AUTO WHITELIST", x: 782, y: 135, height: 26, bg: cTeal700, fg: cWhite, fontSize: 11)
        _ = drawPill(ctx, text: "Model: gemini-3.5-flash-lite (Free Tier)", x: 922, y: 135, height: 26, bg: cTeal100, fg: cTeal800, fontSize: 11)

        // Left Card: Original Dense Text
        let leftCard = CGRect(x: 56, y: 192, width: 568, height: 482)
        fillRoundedRect(ctx, rect: leftCard, radius: 12, fill: cWhite, stroke: cSlate300)
        _ = drawPill(ctx, text: "ORIGINAL ACADEMIC PROSE", x: 80, y: 214, height: 26, bg: cSlate100, fg: cSlate700, fontSize: 11)
        drawText(
            "3.2 Epistemic Calibration Under Distributional Shift",
            in: CGRect(x: 80, y: 254, width: 520, height: 28),
            size: 17,
            weight: .bold,
            color: cSlate900
        )
        drawText(
            "Empirical parameterizations frequently exhibit non-stationary covariate divergence across out-of-distribution strata, inducing heteroscedastic posterior variance that compromises downstream epistemic calibration in longitudinal cohorts [12].",
            in: CGRect(x: 80, y: 292, width: 520, height: 148),
            size: 15,
            weight: .regular,
            color: cSlate700,
            lineSpacing: 6
        )
        drawText("Reference link preserved: [12] Longitudinal Cohort Benchmark", in: CGRect(x: 80, y: 444, width: 520, height: 24), size: 13, weight: .medium, color: cBlue700, underline: true)

        fillRoundedRect(ctx, rect: CGRect(x: 80, y: 492, width: 520, height: 84), radius: 8, fill: cSlate100, stroke: cSlate200)
        drawText("KaTeX / Code Block (Strictly Excluded From Editing)", in: CGRect(x: 96, y: 504, width: 480, height: 20), size: 12, weight: .bold, color: cSlate600)
        drawText("L(θ) = -Σ y_i log(p_θ(x_i)) + λ ||θ||₂²", in: CGRect(x: 96, y: 534, width: 480, height: 26), size: 15, weight: .semibold, color: cSlate900)

        drawText("Original DOM nodes stored strictly in RAM for <10 ms Restore.", in: CGRect(x: 80, y: 620, width: 520, height: 24), size: 13, weight: .medium, color: cSlate500)

        // Right Card: Adapted Output
        let rightCard = CGRect(x: 656, y: 192, width: 568, height: 482)
        fillRoundedRect(ctx, rect: rightCard, radius: 12, fill: cWhite, stroke: cTeal700, lineWidth: 2.0)
        _ = drawPill(ctx, text: "ADAPTED FOR YOUR READER PROFILE", x: 680, y: 214, height: 26, bg: cTeal700, fg: cWhite, fontSize: 11)
        drawText(
            "3.2 How Reliable Predictions Stay Accurate on New Data",
            in: CGRect(x: 680, y: 254, width: 520, height: 28),
            size: 17,
            weight: .bold,
            color: cSlate900
        )
        drawText(
            "When real-world data shifts away from the examples a model trained on (covariate shift), its error margins become uneven across groups. This makes confidence estimates less reliable in multi-year studies [12].",
            in: CGRect(x: 680, y: 292, width: 520, height: 148),
            size: 15.5,
            weight: .regular,
            color: cSlate900,
            lineSpacing: 6
        )
        drawText("Inline link preserved: [12] Longitudinal Cohort Benchmark", in: CGRect(x: 680, y: 444, width: 520, height: 24), size: 13, weight: .medium, color: cBlue700, underline: true)

        fillRoundedRect(ctx, rect: CGRect(x: 680, y: 492, width: 520, height: 84), radius: 8, fill: cMint50, stroke: cTeal500)
        drawText("KaTeX / Code Block Preserved Verbatim", in: CGRect(x: 696, y: 504, width: 480, height: 20), size: 12, weight: .bold, color: cTeal800)
        drawText("L(θ) = -Σ y_i log(p_θ(x_i)) + λ ||θ||₂²", in: CGRect(x: 696, y: 534, width: 480, height: 26), size: 15, weight: .semibold, color: cSlate900)

        drawText("AdSense slots, YouTube players, and equations remain untouched.", in: CGRect(x: 680, y: 620, width: 520, height: 24), size: 13, weight: .semibold, color: cTeal800)

        // Bottom Floating Shadow DOM Pill
        fillRoundedRect(ctx, rect: CGRect(x: 168, y: 698, width: 944, height: 58), radius: 29, fill: cSlate900, stroke: cSlate700)
        drawText("PlainPage   ·   Adapted via gemini-3.5-flash-lite", in: CGRect(x: 196, y: 717, width: 360, height: 22), size: 14, weight: .bold, color: cWhite)
        _ = drawPill(ctx, text: "Show Original", x: 572, y: 711, height: 32, bg: cTeal700, fg: cWhite, fontSize: 12)
        _ = drawPill(ctx, text: "Save Snippet", x: 702, y: 711, height: 32, bg: cSlate800, fg: cWhite, border: cSlate600, fontSize: 12)
        _ = drawPill(ctx, text: "Pause Site", x: 826, y: 711, height: 32, bg: cSlate800, fg: cWhite, border: cSlate600, fontSize: 12)
        _ = drawPill(ctx, text: "Turn Off", x: 938, y: 711, height: 32, bg: cSlate800, fg: cWhite, border: cSlate600, fontSize: 12)
        _ = drawPill(ctx, text: "×", x: 1044, y: 711, height: 32, bg: cSlate800, fg: cSlate300, border: cSlate600, fontSize: 13)
    }
}

// MARK: - Screenshot 2: Popup & Quick Power Controls

func renderScreenshot2(outURL: URL) throws {
    try withCanvas(width: 1280, height: 800, outURL: outURL) { ctx in
        fillGradient(ctx, rect: CGRect(x: 0, y: 0, width: 1280, height: 800), start: cSlate50, end: cSlate100, vertical: true)

        drawHeaderBanner(
            ctx,
            badge: "TOOLBAR POPUP & CONVENIENT OFF SWITCH",
            title: "One-Click Adaptation, Instant Restore & Effortless Power Control",
            subtitle: "Switch PlainPage off globally in one click, manage site permissions cleanly, or trigger via keyboard shortcuts."
        )

        let cards: [(String, String)] = [
            ("1. Convenient Master Power Switch", "Turn off the extension globally from the top of the popup, via the on-page floating pill, or with Alt+Shift+O. Open converted tabs restore immediately."),
            ("2. Whitelist & Blacklist With Clear Precedence", "Add academic sites to Whitelist or distracting sites to Blacklist in one click. Blacklist always overrides Whitelist, and Hard Safety Guard never overrides."),
            ("3. Hybrid Free-First Gemini Engine", "Runs 100% locally via Chrome On-Device Gemini Nano when available, or uses your opt-in free Google AI Studio key with automatic 429/503 fallback."),
            ("4. Universal Snippet Vault Access", "Save adapted paragraphs offline with source links (API keys are never exported) and jump directly into your searchable local Vault.")
        ]

        for (i, item) in cards.enumerated() {
            let cy = 136 + CGFloat(i) * 150
            fillRoundedRect(ctx, rect: CGRect(x: 56, y: cy, width: 650, height: 130), radius: 12, fill: cWhite, stroke: cSlate300)
            drawText(item.0, in: CGRect(x: 80, y: cy + 18, width: 602, height: 26), size: 17, weight: .bold, color: cSlate900)
            drawText(item.1, in: CGRect(x: 80, y: cy + 50, width: 602, height: 68), size: 14, weight: .regular, color: cSlate600, lineSpacing: 4)
        }

        // Right Popup Mockup Card
        let pop = CGRect(x: 758, y: 136, width: 454, height: 590)
        fillRoundedRect(ctx, rect: pop, radius: 16, fill: cWhite, stroke: cSlate300, lineWidth: 2.0)

        drawText("PlainPage", in: CGRect(x: 786, y: 164, width: 220, height: 28), size: 22, weight: .bold, color: cSlate900)
        drawText("Adaptive Reader for Gemini™", in: CGRect(x: 786, y: 194, width: 250, height: 20), size: 13, weight: .regular, color: cSlate500)
        _ = drawPill(ctx, text: "● ON", x: 1106, y: 168, height: 34, bg: cMint50, fg: cTeal800, border: cTeal700, fontSize: 13)

        // Status Card inside popup
        fillRoundedRect(ctx, rect: CGRect(x: 786, y: 234, width: 398, height: 112), radius: 10, fill: cSlate50, stroke: cSlate200)
        _ = drawPill(ctx, text: "WHITELIST AUTO", x: 804, y: 252, height: 24, bg: cTeal700, fg: cWhite, fontSize: 11)
        drawText("pubmed.ncbi.nlm.nih.gov", in: CGRect(x: 940, y: 255, width: 230, height: 22), size: 14, weight: .bold, color: cSlate900)
        drawText("Whitelisted site with Auto-Run active. Original text stays in memory for instant restore.", in: CGRect(x: 804, y: 288, width: 362, height: 48), size: 13, weight: .regular, color: cSlate600, lineSpacing: 3)

        // Primary Action Button
        fillRoundedRect(ctx, rect: CGRect(x: 786, y: 366, width: 398, height: 52), radius: 10, fill: cTeal700)
        drawText("Convert This Page  (Alt+Shift+R)", in: CGRect(x: 786, y: 381, width: 398, height: 24), size: 15, weight: .bold, color: cWhite, align: .center)

        // 2x2 Action Grid
        let gridBtns = [
            ("Whitelist Site", 786.0, 434.0),
            ("Blacklist Site", 992.0, 434.0),
            ("Settings & Profile", 786.0, 492.0),
            ("Snippet Vault", 992.0, 492.0)
        ]
        for (label, bx, by) in gridBtns {
            fillRoundedRect(ctx, rect: CGRect(x: bx, y: by, width: 192, height: 44), radius: 8, fill: cSlate50, stroke: cSlate300)
            drawText(label, in: CGRect(x: bx, y: by + 12, width: 192, height: 20), size: 13.5, weight: .semibold, color: cSlate900, align: .center)
        }

        // Meta Pills
        fillRoundedRect(ctx, rect: CGRect(x: 786, y: 558, width: 186, height: 34), radius: 8, fill: cSlate50, stroke: cSlate200)
        drawText("Auto-Run: ON", in: CGRect(x: 786, y: 566, width: 186, height: 18), size: 12.5, weight: .semibold, color: cSlate700, align: .center)

        fillRoundedRect(ctx, rect: CGRect(x: 984, y: 558, width: 200, height: 34), radius: 8, fill: cSlate50, stroke: cSlate200)
        drawText("Engine: Auto (Nano Ready)", in: CGRect(x: 984, y: 566, width: 200, height: 18), size: 12.5, weight: .semibold, color: cSlate700, align: .center)

        // Footer
        drawText("Independent tool. Not affiliated with Google LLC or Gemini.", in: CGRect(x: 786, y: 656, width: 398, height: 40), size: 12, weight: .regular, color: cSlate500, align: .center)
    }
}

// MARK: - Screenshot 3: Natural-Language Profile, Custom Instructions & Display Profiles

func renderScreenshot3(outURL: URL) throws {
    try withCanvas(width: 1280, height: 800, outURL: outURL) { ctx in
        fillGradient(ctx, rect: CGRect(x: 0, y: 0, width: 1280, height: 800), start: cSlate50, end: cSlate100, vertical: true)

        drawHeaderBanner(
            ctx,
            badge: "NATURAL-LANGUAGE SETTINGS & ACCESSIBILITY",
            title: "Tailor Every Adaptation With Plain English Profile & Custom Instructions",
            subtitle: "Configure your background, Gemini-style personalisation, auto-run whitelist rules, and E-Ink / XR / Handheld modes."
        )

        // Card 1: Reader Profile
        fillRoundedRect(ctx, rect: CGRect(x: 56, y: 126, width: 570, height: 300), radius: 12, fill: cWhite, stroke: cSlate300)
        drawText("1. Your Reader Profile (Natural Language)", in: CGRect(x: 78, y: 146, width: 520, height: 24), size: 16.5, weight: .bold, color: cSlate900)
        fillRoundedRect(ctx, rect: CGRect(x: 78, y: 182, width: 526, height: 162), radius: 8, fill: cSlate50, stroke: cSlate300)
        drawText(
            "Reading level: Year 12 to first-year university plain English.\nPreferred language: English.\nProfession & background: multidisciplinary educator or researcher outside this specialist field. Translate heavy clinical, legal, or physics jargon into clear everyday concepts while keeping key facts accurate.",
            in: CGRect(x: 92, y: 194, width: 498, height: 140),
            size: 13.5,
            weight: .regular,
            color: cSlate900,
            lineSpacing: 5
        )
        _ = drawPill(ctx, text: "Clear Plain English", x: 78, y: 364, height: 30, bg: cSlate100, fg: cSlate700, border: cSlate300, fontSize: 11.5)
        _ = drawPill(ctx, text: "Research & Policy Brief", x: 234, y: 364, height: 30, bg: cMint50, fg: cTeal800, border: cTeal500, fontSize: 11.5)
        _ = drawPill(ctx, text: "ESL Bilingual Support", x: 406, y: 364, height: 30, bg: cSlate100, fg: cSlate700, border: cSlate300, fontSize: 11.5)

        // Card 2: Custom Instructions
        fillRoundedRect(ctx, rect: CGRect(x: 654, y: 126, width: 570, height: 300), radius: 12, fill: cWhite, stroke: cSlate300)
        drawText("2. Custom Instructions (Personalisation)", in: CGRect(x: 676, y: 146, width: 520, height: 24), size: 16.5, weight: .bold, color: cSlate900)
        fillRoundedRect(ctx, rect: CGRect(x: 676, y: 182, width: 526, height: 162), radius: 8, fill: cSlate50, stroke: cSlate300)
        drawText(
            "- Preserve all dates, sample sizes, measurements, and inline citation numbers intact.\n- Define unavoidable specialist acronyms briefly in parentheses on first mention.\n- Keep paragraphs crisp (2-3 sentences) and neutral in tone.",
            in: CGRect(x: 690, y: 194, width: 498, height: 140),
            size: 13.5,
            weight: .regular,
            color: cSlate900,
            lineSpacing: 5
        )
        _ = drawPill(ctx, text: "Keep Citations + Define Jargon", x: 676, y: 364, height: 30, bg: cMint50, fg: cTeal800, border: cTeal500, fontSize: 11.5)
        _ = drawPill(ctx, text: "E-Ink Skimmable Style", x: 912, y: 364, height: 30, bg: cSlate100, fg: cSlate700, border: cSlate300, fontSize: 11.5)

        // Card 3: Whitelist, Blacklist & Auto-Run
        fillRoundedRect(ctx, rect: CGRect(x: 56, y: 448, width: 570, height: 304), radius: 12, fill: cWhite, stroke: cSlate300)
        drawText("3. Whitelist, Blacklist & Auto-Run Toggle", in: CGRect(x: 78, y: 468, width: 520, height: 24), size: 16.5, weight: .bold, color: cSlate900)
        fillRoundedRect(ctx, rect: CGRect(x: 78, y: 504, width: 526, height: 54), radius: 8, fill: cMint50, stroke: cTeal700)
        drawText("[✓] Auto-run automatically on all Whitelisted websites", in: CGRect(x: 94, y: 521, width: 494, height: 22), size: 14, weight: .bold, color: cTeal800)

        drawText("Whitelist (Per-Origin Permission Only):", in: CGRect(x: 78, y: 574, width: 280, height: 20), size: 13, weight: .bold, color: cSlate700)
        _ = drawPill(ctx, text: "arxiv.org", x: 78, y: 602, height: 28, bg: cTeal100, fg: cTeal800, fontSize: 12)
        _ = drawPill(ctx, text: "*.edu.au", x: 178, y: 602, height: 28, bg: cTeal100, fg: cTeal800, fontSize: 12)
        _ = drawPill(ctx, text: "pubmed.ncbi.nlm.nih.gov", x: 274, y: 602, height: 28, bg: cTeal100, fg: cTeal800, fontSize: 12)

        drawText("Blacklist (Always Overrides Whitelist):", in: CGRect(x: 78, y: 650, width: 320, height: 20), size: 13, weight: .bold, color: cSlate700)
        _ = drawPill(ctx, text: "portal.university.edu.au", x: 78, y: 678, height: 28, bg: cSlate100, fg: cSlate700, border: cSlate300, fontSize: 12)
        _ = drawPill(ctx, text: "social-feed.example", x: 284, y: 678, height: 28, bg: cSlate100, fg: cSlate700, border: cSlate300, fontSize: 12)

        // Card 4: Cross-Platform Display & Ergonomics
        fillRoundedRect(ctx, rect: CGRect(x: 654, y: 448, width: 570, height: 304), radius: 12, fill: cWhite, stroke: cSlate300)
        drawText("4. Cross-Platform Display & Ergonomics Profiles", in: CGRect(x: 676, y: 468, width: 520, height: 24), size: 16.5, weight: .bold, color: cSlate900)
        drawText("Same shared core across WebExtensions, Universal Snippet Vault PWA, Android, Apple, HarmonyOS NEXT, Handhelds, and BSD.", in: CGRect(x: 676, y: 500, width: 526, height: 42), size: 13, weight: .regular, color: cSlate600)

        let modes = [
            ("Desktop / ChromeOS / GoogleBook", 676.0, 558.0, true),
            ("Foldable Dual-Pane", 956.0, 558.0, false),
            ("E-Ink 0ms Monochrome", 676.0, 606.0, true),
            ("visionOS / Android XR", 888.0, 606.0, false),
            ("Smart Glasses Glance (15-word bullets)", 676.0, 654.0, false),
            ("SteamOS Handheld D-Pad Focus", 676.0, 700.0, false)
        ]
        for (label, mx, my, active) in modes {
            _ = drawPill(
                ctx,
                text: label,
                x: mx,
                y: my,
                height: 34,
                bg: active ? cTeal700 : cSlate100,
                fg: active ? cWhite : cSlate700,
                border: active ? nil : cSlate300,
                fontSize: 12
            )
        }
    }
}

// MARK: - Screenshot 4: 4-Layer Safety Guard, Privacy & Snippet Vault

func renderScreenshot4(outURL: URL) throws {
    try withCanvas(width: 1280, height: 800, outURL: outURL) { ctx in
        fillGradient(ctx, rect: CGRect(x: 0, y: 0, width: 1280, height: 800), start: cSlate50, end: cSlate100, vertical: true)

        drawHeaderBanner(
            ctx,
            badge: "NON-OVERRIDABLE HARD SAFETY GUARD & ZERO TELEMETRY",
            title: "Local 4-Layer Protection on Banking, Dark Web & High-Risk Sites",
            subtitle: "Evaluated 100% locally in <1 ms with zero browsing history tracking — cannot be bypassed even by Whitelist."
        )

        // Alert Banner
        fillRoundedRect(ctx, rect: CGRect(x: 56, y: 126, width: 1168, height: 88), radius: 12, fill: cAmber50, stroke: cAmber600, lineWidth: 2.0)
        _ = drawPill(ctx, text: "SAFE BLOCK", x: 78, y: 142, height: 26, bg: cAmber600, fg: cWhite, fontSize: 11.5)
        drawText("commbank.com.au  ·  Hard Safety Guard Active", in: CGRect(x: 196, y: 144, width: 640, height: 24), size: 16, weight: .bold, color: cAmber700)
        drawText("Australian and global banking websites, dark web domains, threat hashes, and credential/payment portals are permanently disabled locally.", in: CGRect(x: 78, y: 178, width: 1120, height: 24), size: 13.5, weight: .medium, color: cAmber700)

        // 2x2 Safety Layer Cards
        let layers: [(String, String, CGFloat, CGFloat)] = [
            ("Layer 1 — Dark Web & System Schemes", "Blocks .onion, .i2p, .loki, .freenet, clearnet tor2web gateways, chrome://, extension stores, non-RFC1918 public IP literals, and financial Punycode homographs.", 56, 236),
            ("Layer 2 — Global & Australian Banking", "Blocks Australian Big Four, regional mutuals, neobanks, BPAY/PayID, ATO/myGov, super portals, global banks, .bank/.insurance TLDs, and crypto exchanges.", 654, 236),
            ("Layer 3 — Offline Threat & Illicit Filter", "Runs pure JS SHA-256 prefix matching (<150 KB local filter) + illicit host/path checks and insecure HTTP login blocking without sending any URL externally.", 56, 412),
            ("Layer 4 — High-Risk Portals & Live DOM", "Blocks EHR/health, identity/SSO, password managers, webmail, cloud consoles, and any DOM containing password, card, OTP, or Stripe/PayPal payment frames.", 654, 412)
        ]

        for (title, body, lx, ly) in layers {
            fillRoundedRect(ctx, rect: CGRect(x: lx, y: ly, width: 570, height: 156), radius: 12, fill: cWhite, stroke: cSlate300)
            drawText(title, in: CGRect(x: lx + 22, y: ly + 18, width: 526, height: 26), size: 16.5, weight: .bold, color: cSlate900)
            drawText(body, in: CGRect(x: lx + 22, y: ly + 52, width: 526, height: 88), size: 14, weight: .regular, color: cSlate600, lineSpacing: 5)
        }

        // Bottom Privacy & Snippet Vault Cards
        fillRoundedRect(ctx, rect: CGRect(x: 56, y: 590, width: 570, height: 162), radius: 12, fill: cSlate900)
        _ = drawPill(ctx, text: "ZERO DEVELOPER SERVERS", x: 78, y: 610, height: 24, bg: cTeal700, fg: cWhite, fontSize: 11)
        drawText("Prominent Disclosure & Local Storage Only", in: CGRect(x: 78, y: 644, width: 520, height: 26), size: 16.5, weight: .bold, color: cWhite)
        drawText("Settings & API keys stay in device-local storage only. Paid Gemini models are strictly blocked. Wipe all data and revoke host permissions in one click.", in: CGRect(x: 78, y: 678, width: 520, height: 60), size: 13.5, weight: .regular, color: cSlate300, lineSpacing: 4)

        fillRoundedRect(ctx, rect: CGRect(x: 654, y: 590, width: 570, height: 162), radius: 12, fill: cWhite, stroke: cTeal700, lineWidth: 1.5)
        _ = drawPill(ctx, text: "UNIVERSAL SNIPPET VAULT", x: 676, y: 610, height: 24, bg: cTeal100, fg: cTeal800, fontSize: 11)
        drawText("Offline Search, Export JSON / Markdown & Portable PWA", in: CGRect(x: 676, y: 644, width: 520, height: 26), size: 16.5, weight: .bold, color: cSlate900)
        drawText("Save adapted academic excerpts locally across Desktop, Mobile, E-Ink, Foldable, XR & Handheld targets. Export bundles strip API keys automatically.", in: CGRect(x: 676, y: 678, width: 520, height: 60), size: 13.5, weight: .regular, color: cSlate600, lineSpacing: 4)
    }
}

// MARK: - Promo Small (440x280)

func renderPromoSmall(outURL: URL) throws {
    try withCanvas(width: 440, height: 280, outURL: outURL) { ctx in
        fillGradient(ctx, rect: CGRect(x: 0, y: 0, width: 440, height: 280), start: cSlate900, end: cTeal800)

        drawBrandIcon(ctx, rect: CGRect(x: 24, y: 24, width: 48, height: 48))
        drawText("PlainPage", in: CGRect(x: 86, y: 24, width: 320, height: 30), size: 22, weight: .bold, color: cWhite)
        drawText("Adaptive Reader for Gemini™", in: CGRect(x: 86, y: 52, width: 320, height: 20), size: 13, weight: .medium, color: cTeal100)

        drawText(
            "Convert dense academic & technical websites to your reading level, language & background.",
            in: CGRect(x: 24, y: 98, width: 392, height: 84),
            size: 16.5,
            weight: .semibold,
            color: cSlate50,
            lineSpacing: 4
        )

        _ = drawPill(ctx, text: "On-Device Nano + Free Gemini API", x: 24, y: 196, height: 28, bg: cTeal700, fg: cWhite, border: cTeal500, fontSize: 11.5)
        _ = drawPill(ctx, text: "Local Banking & Dark-Web Block", x: 24, y: 232, height: 26, bg: cSlate800, fg: cSlate100, border: cSlate600, fontSize: 11)
    }
}

// MARK: - Promo Marquee (1400x560)

func renderPromoMarquee(outURL: URL) throws {
    try withCanvas(width: 1400, height: 560, outURL: outURL) { ctx in
        fillGradient(ctx, rect: CGRect(x: 0, y: 0, width: 1400, height: 560), start: cSlate950, end: cTeal800)

        // Left Hero Column
        drawBrandIcon(ctx, rect: CGRect(x: 64, y: 64, width: 68, height: 68))
        _ = drawPill(ctx, text: "INDEPENDENT MV3 UTILITY FOR GEMINI™", x: 150, y: 64, height: 28, bg: cTeal700, fg: cWhite, fontSize: 12)
        drawText("PlainPage", in: CGRect(x: 150, y: 98, width: 560, height: 42), size: 34, weight: .bold, color: cWhite)

        drawText(
            "Turn Complex Websites Into Clear Reading Tailored to You",
            in: CGRect(x: 64, y: 168, width: 690, height: 96),
            size: 36,
            weight: .bold,
            color: cWhite,
            lineSpacing: 4
        )

        drawText(
            "Enter your reading level, target language, profession & background in natural language. Add Gemini-style custom instructions, whitelist auto-run sites, and restore original text in one click.",
            in: CGRect(x: 64, y: 284, width: 680, height: 108),
            size: 18.5,
            weight: .regular,
            color: cSlate200,
            lineSpacing: 6
        )

        _ = drawPill(ctx, text: "Local Gemini Nano + Free API", x: 64, y: 426, height: 38, bg: cTeal500, fg: cSlate950, fontSize: 13)
        _ = drawPill(ctx, text: "4-Layer Banking & Dark-Web Block", x: 300, y: 426, height: 38, bg: cSlate800, fg: cWhite, border: cSlate600, fontSize: 13)
        _ = drawPill(ctx, text: "1-Click Power Off", x: 586, y: 426, height: 38, bg: cSlate800, fg: cWhite, border: cSlate600, fontSize: 13)

        // Right Visual Preview Card
        let card = CGRect(x: 796, y: 64, width: 540, height: 432)
        fillRoundedRect(ctx, rect: card, radius: 18, fill: cWhite, stroke: cTeal500, lineWidth: 2.0)

        _ = drawPill(ctx, text: "ACADEMIC JARGON → CLEAR ENGLISH", x: 828, y: 94, height: 28, bg: cTeal100, fg: cTeal800, fontSize: 11.5)
        fillRoundedRect(ctx, rect: CGRect(x: 828, y: 140, width: 476, height: 110), radius: 10, fill: cSlate100)
        drawText("Original: \"...heteroscedastic posterior variance compromises longitudinal calibration [12].\"", in: CGRect(x: 846, y: 156, width: 440, height: 78), size: 15, weight: .regular, color: cSlate600, lineSpacing: 4)

        fillRoundedRect(ctx, rect: CGRect(x: 828, y: 268, width: 476, height: 128), radius: 10, fill: cMint50, stroke: cTeal700, lineWidth: 1.5)
        drawText("Adapted: \"Error margins become uneven when real-world data shifts, making confidence scores less reliable in long-term studies [12].\"", in: CGRect(x: 846, y: 286, width: 440, height: 92), size: 16, weight: .semibold, color: cSlate900, lineSpacing: 4)

        fillRoundedRect(ctx, rect: CGRect(x: 828, y: 416, width: 476, height: 48), radius: 24, fill: cSlate900)
        drawText("Show Original   ·   Save Snippet   ·   Turn Off", in: CGRect(x: 828, y: 429, width: 476, height: 22), size: 14, weight: .bold, color: cWhite, align: .center)
    }
}

// MARK: - Main Entry

let args = CommandLine.arguments
guard args.count >= 2 else {
    fputs("Usage: render_store_assets.swift <output-directory>\n", stderr)
    exit(2)
}

let outDir = URL(fileURLWithPath: args[1], isDirectory: true)
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

try renderScreenshot1(outURL: outDir.appendingPathComponent("screenshot-1-academic-adaptation.rgb"))
try renderScreenshot2(outURL: outDir.appendingPathComponent("screenshot-2-popup-and-power-controls.rgb"))
try renderScreenshot3(outURL: outDir.appendingPathComponent("screenshot-3-profile-and-custom-instructions.rgb"))
try renderScreenshot4(outURL: outDir.appendingPathComponent("screenshot-4-safety-guard-and-privacy.rgb"))
try renderPromoSmall(outURL: outDir.appendingPathComponent("promo-small-440x280.rgb"))
try renderPromoMarquee(outURL: outDir.appendingPathComponent("promo-marquee-1400x560.rgb"))
print("Rendered 6 raw RGB24 asset buffers cleanly.")
