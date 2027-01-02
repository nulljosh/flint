import SwiftUI

enum SidebarItem: String, CaseIterable, Identifiable {
    case feed = "Feed"
    case create = "Create"
    case profile = "Profile"

    var id: String { rawValue }

    var icon: String {
        switch self {
        case .feed: return "flame"
        case .create: return "plus.circle"
        case .profile: return "person.circle"
        }
    }
}

struct ContentView: View {
    @Environment(AppState.self) private var appState
    // ponytail: `-profile` launch arg opens on Profile for screenshots
    @State private var selectedItem: SidebarItem = ProcessInfo.processInfo.arguments.contains("-profile") ? .profile : ProcessInfo.processInfo.arguments.contains("-brainstorm") ? .create : .feed
    var body: some View {
        @Bindable var appState = appState
        NavigationStack {
            ZStack(alignment: .top) {
                switch selectedItem {
                case .feed:
                    FeedView()
                case .create:
                    CreateView(selectedItem: $selectedItem)
                case .profile:
                    ProfileView()
                }

                if appState.errorBanner != nil {
                    ErrorBanner()
                        .transition(.move(edge: .top).combined(with: .opacity))
                }
            }
            .animation(.spring(duration: 0.3), value: appState.errorBanner != nil)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        // A safe area inset stops at the split view, so the last rows would stay under the bar.
        // The margin reaches every list and page inside.
        .contentMargins(.bottom, BottomBar.height, for: .scrollContent)
        .overlay(alignment: .bottom) {
            BottomBar(selection: $selectedItem)
        }
        .sheet(isPresented: $appState.showAuth) {
            AuthSheet()
                .environment(appState)
        }
        .onReceive(NotificationCenter.default.publisher(for: .navigateToCreate)) { _ in
            selectedItem = appState.isLoggedIn ? .create : selectedItem
            if !appState.isLoggedIn { appState.showAuth = true }
        }
    }
}

// MARK: - Bottom Bar

/// Feed on the left, Create in the middle, Profile and settings on the right.
struct BottomBar: View {
    /// The glass and the space around it.
    static let height: CGFloat = 82

    @Environment(AppState.self) private var appState
    @Binding var selection: SidebarItem

    var body: some View {
        HStack(spacing: 4) {
            ForEach(Array(SidebarItem.allCases.enumerated()), id: \.element) { index, item in
                let selected = selection == item
                Button {
                    if item == .create && !appState.isLoggedIn {
                        appState.showAuth = true
                    } else {
                        selection = item
                    }
                } label: {
                    VStack(spacing: 3) {
                        Image(systemName: selected ? "\(item.icon).fill" : item.icon)
                            .font(.system(size: 20))
                            .frame(height: 22)
                        Text(item.rawValue).font(.caption.weight(selected ? .semibold : .regular))
                    }
                    .foregroundStyle(selected ? Color.flintBlue : Color.primary)
                    .frame(width: 92, height: 50)
                    .background(selected ? Color.primary.opacity(0.09) : .clear, in: Capsule())
                    .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .keyboardShortcut(KeyEquivalent(Character("\(index + 1)")), modifiers: .command)
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
        .padding(5)
        .liquidGlass(in: Capsule(), interactive: true)
        .padding(.top, 8)
        .padding(.bottom, 14)
        .frame(maxWidth: .infinity)
    }
}

// MARK: - Error Banner

struct ErrorBanner: View {
    @Environment(AppState.self) private var appState

    var body: some View {
        if let msg = appState.errorBanner {
            HStack {
                Image(systemName: "exclamationmark.triangle.fill")
                    .foregroundStyle(.white)
                Text(msg)
                    .font(.caption)
                    .foregroundStyle(.white)
                    .lineLimit(2)
                Spacer()
                Button {
                    appState.dismissError()
                } label: {
                    Image(systemName: "xmark")
                        .font(.caption2.bold())
                        .foregroundStyle(.white.opacity(0.8))
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(Color.red.opacity(0.9), in: RoundedRectangle(cornerRadius: 8))
            .padding(.horizontal, 16)
            .padding(.top, 4)
        }
    }
}

// MARK: - Color Extension

extension Color {
    // Apple's own colours, so the app follows the system. The web copies them in brand/tokens.css.
    // flintBlue tints text, bulb fills buttons.
    static let flintBlue = Color.blue
    static let bulb = Color.blue
    static let paper = Color(nsColor: .windowBackgroundColor)
    static let card = Color(nsColor: .controlBackgroundColor)
    static let hairline = Color(nsColor: .separatorColor)
    static let onAccent = Color.white

    init(hex: String) {
        let scanner = Scanner(string: hex)
        var rgb: UInt64 = 0
        scanner.scanHexInt64(&rgb)
        self.init(
            red: Double((rgb >> 16) & 0xFF) / 255,
            green: Double((rgb >> 8) & 0xFF) / 255,
            blue: Double(rgb & 0xFF) / 255
        )
    }
}

// The primary action everywhere: flat blue, white label.
struct PrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .foregroundStyle(Color.onAccent)
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(Color.bulb.opacity(isEnabled ? 1 : 0.4), in: Capsule())
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
    }
}

#Preview {
    ContentView()
        .environment(AppState())
        .frame(width: 900, height: 600)
}

#Preview("Bottom bar") {
    ZStack(alignment: .bottom) {
        VStack(alignment: .leading, spacing: 14) {
            ForEach(0..<9) { Text("Idea \($0 + 1): words scroll under the glass, and the sides stay clear.").font(.title3) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(20)
        BottomBar(selection: .constant(.feed))
    }
    .environment(AppState())
    .frame(width: 720, height: 300)
    .background(Color.paper)
}
