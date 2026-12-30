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
        .safeAreaInset(edge: .bottom, spacing: 0) {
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
    @Environment(AppState.self) private var appState
    @Binding var selection: SidebarItem

    var body: some View {
        HStack(spacing: 0) {
            ForEach(SidebarItem.allCases) { item in
                Button {
                    if item == .create && !appState.isLoggedIn {
                        appState.showAuth = true
                    } else {
                        selection = item
                    }
                } label: {
                    VStack(spacing: 4) {
                        Image(systemName: selection == item ? "\(item.icon).fill" : item.icon)
                            .font(.title2)
                            .foregroundStyle(selection == item ? Color.onAccent : Color.secondary)
                            .frame(width: 56, height: 32)
                            .background(selection == item ? Color.bulb : .clear, in: Capsule())
                        Text(item.rawValue).font(.caption)
                    }
                    .foregroundStyle(selection == item ? Color.sparkBlue : Color.secondary)
                    .frame(maxWidth: .infinity, minHeight: 48)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .keyboardShortcut(KeyEquivalent(Character("\(SidebarItem.allCases.firstIndex(of: item)! + 1)")), modifiers: .command)
                .accessibilityAddTraits(selection == item ? .isSelected : [])
            }
        }
        .frame(maxWidth: 480)
        .padding(.vertical, 4)
        .frame(maxWidth: .infinity)
        .background(.bar)
        .overlay(alignment: .top) { Divider() }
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
    // ponytail: old name kept. It tints text (pine, or gold in the dark); bulb is the gold fill.
    static let sparkBlue = Color(nsColor: NSColor(name: nil) { a in
        a.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? NSColor(srgbRed: 1.000, green: 0.753, blue: 0.267, alpha: 1) : NSColor(srgbRed: 0.059, green: 0.420, blue: 0.290, alpha: 1)
    })
    static let bulb = Color(nsColor: NSColor(srgbRed: 1.000, green: 0.725, blue: 0.220, alpha: 1))
    static let paper = dynamic(light: (0.953, 0.976, 0.965), dark: (0.059, 0.173, 0.125))
    static let card = dynamic(light: (1.000, 1.000, 1.000), dark: (0.098, 0.239, 0.180))
    static let hairline = dynamic(light: (0.796, 0.878, 0.839), dark: (0.216, 0.396, 0.310))

    private static func dynamic(light: (Double, Double, Double), dark: (Double, Double, Double)) -> Color {
        Color(nsColor: NSColor(name: nil) { a in
            let c = a.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? dark : light
            return NSColor(srgbRed: c.0, green: c.1, blue: c.2, alpha: 1)
        })
    }
    static let onAccent = Color(nsColor: NSColor(srgbRed: 0.063, green: 0.161, blue: 0.122, alpha: 1))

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

// The primary action everywhere: flat yellow, black label.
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
