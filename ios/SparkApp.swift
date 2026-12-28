import SwiftUI
import UserNotifications

// Daily 9am local nudge, matches the cron that posts the morning idea.
enum DailyIdea {
    static func schedule() async {
        let center = UNUserNotificationCenter.current()
        guard (try? await center.requestAuthorization(options: [.alert, .sound])) == true else { return }
        let content = UNMutableNotificationContent()
        content.title = "Today's idea is here"
        content.body = "See what sparked this morning."
        let trigger = UNCalendarNotificationTrigger(dateMatching: DateComponents(hour: 9), repeats: true)
        try? await center.add(UNNotificationRequest(identifier: "daily-idea", content: content, trigger: trigger))
    }

    static func cancel() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["daily-idea"])
    }
}

@main
struct SparkApp: App {
    @State private var appState = AppState()
    @State private var showSplash = true
    // Screenshot runs skip the tour so every shot lands on the real app.
    @AppStorage("tutorial_done") private var tutorialDone = CommandLine.arguments.contains("UITEST_SNAPSHOT")

    var body: some Scene {
        WindowGroup {
            ZStack {
                ContentView()
                    .environment(appState)
                    .overlay { WhatsNewSheet() }
                    .tracksPro(appState)
                    .sheet(isPresented: .constant(CommandLine.arguments.contains("UITEST_PAYWALL"))) { FlintProView(appState: appState) }  // the App Review image

                if !tutorialDone {
                    TutorialView { withAnimation(.easeInOut(duration: 0.4)) { tutorialDone = true } }
                        .environment(appState)
                        .transition(.opacity)
                }

                if showSplash {
                    SplashView()
                        .transition(.opacity)
                        .zIndex(1)
                }
            }
            .animation(.easeInOut(duration: 0.8), value: showSplash)
            .task {
                // Someone already signed in has used the app; the tour is for newcomers.
                if appState.isLoggedIn { tutorialDone = true }
                try? await Task.sleep(for: .seconds(1.8))
                showSplash = false
            }
            // The keychain outlives a reinstall, so a fresh install can already be signed in.
            // Wait for the splash so the prompt lands on the feed, not on a blank screen.
            .task(id: appState.isLoggedIn && tutorialDone && !showSplash) {
                if appState.isLoggedIn, tutorialDone, !showSplash, UserDefaults.standard.object(forKey: "daily_idea") as? Bool ?? true { await DailyIdea.schedule() }
            }
        }
    }
}

struct SplashView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var stoneIn = false
    @State private var lit = false
    @State private var titleIn = false

    private let ink = Color(hex: "ffffff")

    var body: some View {
        ZStack {
            Color(hex: "14181f").ignoresSafeArea()

            VStack(spacing: 24) {
                // The mark in two pieces on one 200 pt canvas: the stone settles,
                // then its edge catches fire.
                ZStack {
                    Image("SplashStone")
                        .resizable()
                        .foregroundStyle(ink)
                        .opacity(stoneIn ? 1 : 0)
                        .offset(y: stoneIn ? 0 : 12)
                    Image("SplashFire")
                        .resizable()
                        .foregroundStyle(Color(hex: "ff8a2b"))
                        .shadow(color: Color(hex: "ff8a2b").opacity(lit ? 0.7 : 0), radius: lit ? 18 : 0)
                        .scaleEffect(lit ? 1 : 0.96, anchor: .center)
                        .opacity(lit ? 1 : 0)
                }
                .frame(width: 200, height: 200)

                VStack(spacing: 8) {
                    Text("Flint")
                        .font(.system(size: 40, weight: .bold, design: .default))
                        .foregroundStyle(ink)
                    Text("Ideas worth building.")
                        .font(.subheadline)
                        .foregroundStyle(ink.opacity(0.65))
                }
                .opacity(titleIn ? 1 : 0)
                .offset(y: titleIn ? 0 : 8)
            }
        }
        .task {
            if reduceMotion {
                stoneIn = true; lit = true; titleIn = true
                return
            }
            withAnimation(.easeOut(duration: 0.4)) { stoneIn = true }
            try? await Task.sleep(for: .seconds(0.35))
            withAnimation(.spring(response: 0.5, dampingFraction: 0.55)) { lit = true }
            try? await Task.sleep(for: .seconds(0.2))
            withAnimation(.easeOut(duration: 0.5)) { titleIn = true }
        }
    }
}
