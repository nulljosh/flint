import SwiftUI

struct IdeaBaseView: View {
    @Environment(AppState.self) private var appState

    @State private var ideaBases: [IdeaBase] = []
    // -brainstorm (store shots) types a sample topic in, so the form shows what it is for.
    @State private var topic = ProcessInfo.processInfo.arguments.contains("-brainstorm") ? "Side projects for a carpenter" : ""
    @State private var description = ProcessInfo.processInfo.arguments.contains("-brainstorm") ? "Weekends only, under $200 to start" : ""
    @State private var isCreating = false
    @State private var errorMsg: String?
    @State private var isLoading = false
    @State private var hasLoaded = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                TextField("Pick a topic", text: $topic)
                    .textFieldStyle(.plain)
                    .font(.title2.bold())
                    .padding(12)
                    .background(.quaternary.opacity(0.5), in: RoundedRectangle(cornerRadius: 12))
                TextField("Anything to keep in mind? (optional)", text: $description)
                    .textFieldStyle(.plain)
                    .padding(12)
                    .background(.quaternary.opacity(0.5), in: RoundedRectangle(cornerRadius: 12))

                HStack {
                    Text(errorMsg ?? "Flint writes three ideas about it.")
                        .font(.callout)
                        .foregroundStyle(errorMsg != nil ? .red : .secondary)
                    Spacer()
                    Button(action: generate) {
                        if isCreating { ProgressView().controlSize(.small) }
                        else { Text("Write three ideas").fontWeight(.semibold) }
                    }
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(topic.trimmingCharacters(in: .whitespaces).isEmpty || isCreating || !appState.isLoggedIn)
                }

                VStack(alignment: .leading, spacing: 8) { FlintProSection(appState: appState) }
                    .font(.callout)

                if isLoading {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 24)
                } else if !ideaBases.isEmpty {
                    Text("Recent topics")
                        .font(.headline)
                        .padding(.top, 24)
                    ForEach(ideaBases) { ib in
                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text(ib.topic).fontWeight(.semibold)
                                Spacer()
                                if let n = ib.postIds?.count, n > 0 {
                                    Text("\(n) idea\(n == 1 ? "" : "s")")
                                        .font(.callout)
                                        .foregroundStyle(.secondary)
                                }
                            }
                            if let desc = ib.description, !desc.isEmpty {
                                Text(desc)
                                    .font(.callout)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(2)
                            }
                        }
                        .accessibilityElement(children: .combine)
                        Divider()
                    }
                }
            }
            .frame(maxWidth: 560)
            .padding(24)
            .frame(maxWidth: .infinity)
        }
        .task {
            guard !hasLoaded else { return }
            await load()
            hasLoaded = true
        }
    }

    private func load() async {
        isLoading = true
        ideaBases = (try? await appState.fetchIdeaBases()) ?? []
        isLoading = false
    }

    private func generate() {
        isCreating = true
        errorMsg = nil
        Task {
            do {
                let ib = try await appState.createIdeaBase(topic: topic, description: description.isEmpty ? nil : description)
                ideaBases.insert(ib, at: 0)
                topic = ""
                description = ""
            } catch {
                errorMsg = error.localizedDescription
            }
            isCreating = false
        }
    }
}

#Preview {
    @Previewable @State var state = {
        let state = AppState()
        state.user = AuthResponse(token: "", username: "preview", userId: "preview")
        state.pro = ProStatus(isPro: false, source: nil)
        return state
    }()
    IdeaBaseView()
        .environment(state)
        .frame(width: 900, height: 600)
}
