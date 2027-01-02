import SwiftUI

struct CreateView: View {
    @Environment(AppState.self) private var appState
    @Binding var selectedItem: SidebarItem

    @State private var title = ""
    @State private var content = ""
    @State private var isPosting = false
    @State private var errorMsg: String?
    // -brainstorm opens straight on Brainstorm (store shots): Write never shows, so its input-source badge cannot stick to the window.
    @State private var brainstorm = ProcessInfo.processInfo.arguments.contains("-brainstorm")

    var body: some View {
        if !appState.isLoggedIn {
            VStack(spacing: 12) {
                Image(systemName: "lock")
                    .font(.system(size: 36))
                    .foregroundStyle(.secondary)
                Text("Sign in to post")
                    .font(.headline)
                Text("Free to browse. Sign in to vote, post and build.")
                    .foregroundStyle(.secondary)
                Button("Sign in or create account") {
                    appState.showAuth = true
                }
                .buttonStyle(PrimaryButtonStyle())
                .tint(.flintBlue)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            VStack(spacing: 0) {
            Picker("Mode", selection: $brainstorm) {
                Text("Write").tag(false)
                Text("Brainstorm").tag(true)
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            .frame(maxWidth: 260)
            .padding(.top, 12)
            if brainstorm {
                IdeaBaseView()
            } else {
            VStack(alignment: .leading, spacing: 12) {
                TextField("Name your idea", text: $title)
                    .textFieldStyle(.plain)
                    .font(.title2.bold())
                    .padding(12)
                    .background(.quaternary.opacity(0.5), in: RoundedRectangle(cornerRadius: 12))

                TextEditor(text: $content)
                    .font(.body)
                    .scrollContentBackground(.hidden)
                    .frame(height: 160)
                    .padding(.horizontal, 7) // the editor insets its own text by 5
                    .padding(.vertical, 12)
                    .background(.quaternary.opacity(0.5), in: RoundedRectangle(cornerRadius: 12))
                    .overlay(alignment: .topLeading) {
                        if content.isEmpty {
                            Text("What is it, and who is it for?")
                                .foregroundStyle(.secondary)
                                .padding(12)
                                .allowsHitTesting(false)
                                .accessibilityHidden(true)
                        }
                    }
                    .accessibilityLabel("What is it, and who is it for?")

                HStack {
                    Text(errorMsg ?? "\(content.count)/500")
                        .font(.callout)
                        .monospacedDigit()
                        .foregroundStyle(errorMsg != nil || content.count > 500 ? .red : .secondary)
                    Spacer()
                    Button(action: post) {
                        if isPosting {
                            ProgressView().controlSize(.small)
                        } else {
                            Text("Post").fontWeight(.semibold)
                        }
                    }
                    .buttonStyle(PrimaryButtonStyle())
                    .disabled(!canPost)
                    .keyboardShortcut(.return, modifiers: .command)
                }

                Text("Your idea is posted under Apache 2.0, so anyone can build it.")
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            .frame(maxWidth: 560)
            .padding(24)
            .frame(maxHeight: .infinity, alignment: .top)
            }
            }
            .navigationTitle("Create")
        }
    }

    private var canPost: Bool {
        appState.isLoggedIn && !title.trimmingCharacters(in: .whitespaces).isEmpty &&
            !content.trimmingCharacters(in: .whitespaces).isEmpty && content.count <= 500 && !isPosting
    }

    private func post() {
        isPosting = true
        errorMsg = nil
        Task {
            do {
                let post = try await appState.createPost(title: title, content: content, category: "General")
                await appState.requestEnrichment(postId: post.id)
                title = ""
                content = ""
                selectedItem = .feed
            } catch {
                errorMsg = error.localizedDescription
            }
            isPosting = false
        }
    }
}

#Preview {
    @Previewable @State var state = {
        let state = AppState()
        state.user = AuthResponse(token: "", username: "preview", userId: "preview")
        return state
    }()
    CreateView(selectedItem: .constant(.create))
        .environment(state)
        .frame(width: 900, height: 600)
}
