import SwiftUI

/// ComputerCyantist brand system: palette, gradients, type and the logo mark.
/// Navy and cyan come from the ComputerCyantist logo; the mark is drawn from BrandMarkGeometry.
enum Brand {
    static let navy = Color(hex: "#061842")
    static let navyDeep = Color(hex: "#030F2B")
    static let navyLight = Color(hex: "#133A73")
    /// The logo's brain colour. Reads best on navy and other dark surfaces.
    static let cyan = Color(hex: "#7EDAE2")
    static let tealSolid = Color(hex: "#0E8C9B")
    static let blueSolid = Color(hex: "#2D5BC4")
    /// Main accent: deep teal on light backgrounds, logo cyan in dark mode.
    static let teal = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0x7EDAE2) : UIColor(hex: 0x0A7A8C) })
    /// Secondary accent: navy blue on light backgrounds, soft blue in dark mode.
    static let blue = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0x8EB1FF) : UIColor(hex: 0x1E4FB8) })
    static let aqua = Color(hex: "#7EDAE2")
    static let amber = Color(hex: "#FBBF24")
    static let mint = Color(hex: "#34D399")
    static let rose = Color(hex: "#FB7185")
    static let ink = navyDeep
    static let inkSoft = Color(hex: "#0A1F4A")
    static let stage = navy

    static let gradient = LinearGradient(colors: [navy, navyLight, Color(hex: "#0A7A8C")], startPoint: .topLeading, endPoint: .bottomTrailing)
    static let softGradient = LinearGradient(colors: [Color(hex: "#0A7A8C").opacity(0.16), navyLight.opacity(0.14)], startPoint: .topLeading, endPoint: .bottomTrailing)
    static let warm = LinearGradient(colors: [amber, Color(hex: "#F97316")], startPoint: .topLeading, endPoint: .bottomTrailing)

    static func difficultyColor(_ d: String) -> Color {
        switch d {
        case "Easy": return Color(hex: "#22C55E")
        case "Medium": return Color(hex: "#F59E0B")
        default: return Color(hex: "#EF4444")
        }
    }

    static func categoryTitle(_ c: String) -> String {
        switch c {
        case "spring-boot": return "Spring Boot"
        case "angular": return "Angular"
        case "ai-engineering": return "AI Engineering"
        case "system-design": return "Senior Design"
        default: return "Algorithms"
        }
    }

    static func languageTitle(_ lang: String) -> String {
        switch lang {
        case "python": return "Python"
        case "java": return "Java"
        case "typescript": return "TypeScript"
        case "html": return "HTML"
        case "yaml": return "YAML"
        case "properties": return "Properties"
        case "json": return "JSON"
        default: return lang.capitalized
        }
    }
}

extension Color {
    init(hex: String) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        var v: UInt64 = 0
        Scanner(string: s).scanHexInt64(&v)
        let r, g, b: Double
        if s.count == 6 {
            r = Double((v >> 16) & 0xFF) / 255
            g = Double((v >> 8) & 0xFF) / 255
            b = Double(v & 0xFF) / 255
        } else {
            r = 0.5; g = 0.5; b = 0.5
        }
        self.init(.sRGB, red: r, green: g, blue: b, opacity: 1)
    }
}

extension UIColor {
    convenience init(hex: UInt32) {
        self.init(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }
}

extension Font {
    static func brand(_ size: CGFloat, _ weight: Font.Weight = .bold) -> Font {
        .system(size: size, weight: weight, design: .rounded)
    }
}

/// The ComputerCyantist mark: a brain whose hemispheres are wired with circuit traces.
/// Traces are cut out of the shape, so it works on any background.
struct LogoMark: View {
    var size: CGFloat = 64
    var color: Color = Brand.cyan

    var body: some View {
        Canvas { ctx, sz in
            let k = sz.width / 100
            let g = BrandMarkGeometry.self
            ctx.drawLayer { layer in
                for mirrored in [false, true] {
                    var lobes = Path()
                    for (x, y, r) in g.lobes {
                        let cx = mirrored ? 100 - x : x
                        lobes.addEllipse(in: CGRect(x: (cx - r) * k, y: (y - r) * k, width: 2 * r * k, height: 2 * r * k))
                    }
                    let clip = mirrored
                        ? CGRect(x: (50 + g.gap) * k, y: 0, width: (50 - g.gap) * k, height: sz.height)
                        : CGRect(x: 0, y: 0, width: (50 - g.gap) * k, height: sz.height)
                    layer.drawLayer { half in
                        half.clip(to: Path(clip))
                        half.fill(lobes, with: .color(color))
                    }
                }
                var traces = Path(), pads = Path()
                for t in g.traces {
                    for mirrored in [false, true] {
                        let pts = t.map { CGPoint(x: (mirrored ? 100 - $0.x : $0.x) * k, y: $0.y * k) }
                        traces.addLines(pts)
                        if let end = pts.last {
                            let r = g.pad * k
                            pads.addEllipse(in: CGRect(x: end.x - r, y: end.y - r, width: 2 * r, height: 2 * r))
                        }
                    }
                }
                layer.blendMode = .destinationOut
                layer.stroke(traces, with: .color(.black), style: StrokeStyle(lineWidth: g.stroke * k, lineCap: .butt, lineJoin: .round))
                layer.fill(pads, with: .color(.black))
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

/// App-icon style tile: navy with a soft glow behind the mark.
struct LogoTile: View {
    var size: CGFloat = 72
    var body: some View {
        RoundedRectangle(cornerRadius: size * 0.24, style: .continuous)
            .fill(RadialGradient(colors: [Brand.navyLight, Brand.navy], center: UnitPoint(x: 0.5, y: 0.42), startRadius: 0, endRadius: size * 0.62))
            .frame(width: size, height: size)
            .overlay(LogoMark(size: size * 0.66))
            .shadow(color: Brand.navy.opacity(0.35), radius: size * 0.12, y: size * 0.06)
    }
}

/// One-line "ComputerCyantist" wordmark.
struct Wordmark: View {
    var size: CGFloat = 34
    var body: some View {
        HStack(spacing: 0) {
            Text("Computer").foregroundStyle(.primary)
            Text("Cyantist").foregroundStyle(Brand.teal)
        }
        .font(.system(size: size, weight: .heavy, design: .rounded))
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("ComputerCyantist")
    }
}

/// The logo's stacked lockup: "computer" over a letter-spaced "CYANTIST", for dark surfaces.
struct BrandLockup: View {
    var size: CGFloat = 44
    var body: some View {
        VStack(spacing: size * 0.08) {
            Text("computer")
                .font(.system(size: size, weight: .bold, design: .rounded))
                .foregroundStyle(.white)
            Text("CYANTIST")
                .font(.system(size: size * 0.27, weight: .semibold, design: .rounded))
                .tracking(size * 0.13)
                .foregroundStyle(Brand.cyan)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("ComputerCyantist")
    }
}
