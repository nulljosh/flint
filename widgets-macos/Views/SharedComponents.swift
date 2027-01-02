import SwiftUI

// MARK: - Brand Colors

extension Color {
    static let flintBlue = Color.blue

    /// Flint accent orange — for flame/hot indicators
    static let flintOrange = Color.orange

    /// Flint green — for positive stats
    static let flintGreen = Color.green
}

// MARK: - Category Pill

struct FlintCategoryPill: View {
    let text: String

    init(_ text: String) {
        self.text = text
    }

    var body: some View {
        Text(text)
            .font(.system(size: 8, weight: .semibold))
            .padding(.horizontal, 5)
            .padding(.vertical, 2)
            .background(Color.flintBlue.opacity(0.12), in: Capsule())
            .foregroundStyle(Color.flintBlue)
    }
}
