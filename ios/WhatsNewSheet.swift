import SwiftUI

private let whatsNewVersion = "4.0"
private let whatsNewRows: [(icon: String, text: String)] = [
    ("hammer", "Apps you build remember what you typed, and open again next time."),
    ("doc.richtext", "They can use your photos and save a PDF."),
    ("wand.and.stars", "Change it: say what to change, and undo it if you liked the old one."),
]

struct WhatsNewSheet: View {
    @AppStorage("whats_new_seen_version") private var seenVersion = ""
    @AppStorage("tutorial_done") private var tutorialDone = false
    @State private var isPresented = false

    var body: some View {
        Color.clear
            .task {
                // Wait for the splash to fade before showing anything.
                try? await Task.sleep(for: .seconds(1.6))
                // Newcomers get the tour instead; this sheet is for people updating.
                if !tutorialDone { seenVersion = whatsNewVersion }
                // The paywall test opens Flint Pro at launch; a second sheet would cover it.
                isPresented = seenVersion != whatsNewVersion && !CommandLine.arguments.contains("UITEST_PAYWALL")
            }
            .sheet(isPresented: $isPresented) {
                VStack(alignment: .leading, spacing: 20) {
                    Text("New in Flint \(whatsNewVersion)")
                        .font(.title2.bold())

                    VStack(alignment: .leading, spacing: 16) {
                        ForEach(whatsNewRows, id: \.text) { row in
                            HStack(alignment: .firstTextBaseline, spacing: 14) {
                                Image(systemName: row.icon)
                                    .foregroundStyle(Color.flintBlue)
                                    .frame(width: 22)
                                Text(row.text)
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }
                    .font(.body)
                    .fixedSize(horizontal: false, vertical: true)

                    Spacer(minLength: 0)

                    Button {
                        seenVersion = whatsNewVersion
                        isPresented = false
                    } label: {
                        Text("Got it")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(PrimaryButtonStyle())
                    .controlSize(.large)
                    .tint(.flintBlue)
                }
                .padding(.horizontal, 28)
                .padding(.top, 36)
                .padding(.bottom, 24)
                .frame(maxHeight: .infinity, alignment: .top)
                .presentationDetents([.medium])
                .presentationDragIndicator(.visible)
            }
    }
}
