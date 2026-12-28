import SwiftUI

// MARK: - Brand Colors

extension Color {
    /// Spark primary blue — matches the app's sparkBlue
#if os(macOS)
    static let sparkBlue = Color(nsColor: NSColor(name: nil) { a in
        a.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? NSColor(srgbRed: 0.949, green: 0.788, blue: 0.298, alpha: 1) : NSColor(srgbRed: 0.067, green: 0.067, blue: 0.067, alpha: 1)
    })
#else
    static let sparkBlue = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.949, green: 0.788, blue: 0.298, alpha: 1) : UIColor(white: 0.067, alpha: 1) })
#endif

    /// Spark accent orange — for flame/hot indicators
    static let sparkOrange = Color(red: 255/255, green: 133/255, blue: 27/255)

    /// Spark green — for positive stats
    static let sparkGreen = Color(red: 48/255, green: 209/255, blue: 88/255)
}

// MARK: - Category Pill

struct SparkCategoryPill: View {
    let text: String

    init(_ text: String) {
        self.text = text
    }

    var body: some View {
        Text(text)
            .font(.system(size: 8, weight: .semibold))
            .padding(.horizontal, 5)
            .padding(.vertical, 2)
            .background(Color.sparkBlue.opacity(0.12), in: Capsule())
            .foregroundStyle(Color.sparkBlue)
    }
}
