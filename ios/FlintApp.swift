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
struct FlintApp: App {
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
