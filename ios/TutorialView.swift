import SwiftUI

/// First-launch tour. Not slides: the visitor votes on a sample idea, opens its
/// brief and brainstorms a topic, then gets asked to join. Everything here is local
/// sample data, so it works offline and touches no account.
/// Reset in the simulator with `defaults delete com.heyitsmejosh.spark tutorial_done`.
struct TutorialView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let onDone: () -> Void

    @State private var step = 0
    @State private var voted = false
    @State private var opened = false
    @State private var topic: String?
    @State private var shownIdeas = 0
    @State private var pulse = false

    private let lastStep = 4

    var body: some View {
        VStack(spacing: 0) {
            header
            Spacer(minLength: 16)
            stage
                .frame(maxWidth: 400)
                .padding(.horizontal, 24)
            Spacer(minLength: 16)
            caption
                .padding(.horizontal, 32)
                .padding(.bottom, 24)
            actions
                .frame(maxWidth: 400)
                .padding(.horizontal, 24)
                .padding(.bottom, 16)
        }
        .background(Color.paper.ignoresSafeArea())
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true)) { pulse = true }
        }
    }

    // MARK: - Pieces

    private var header: some View {
        HStack {
            HStack(spacing: 6) {
                ForEach(0...lastStep, id: \.self) { i in
                    Capsule()
                        .fill(i <= step ? Color.bulb : Color.hairline)
                        .frame(width: i == step ? 24 : 8, height: 8)
                }
            }
            .animation(.spring(duration: 0.3), value: step)
            Spacer()
            if step < lastStep {
                Button("Skip") { go(to: lastStep) }
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(.horizontal, 24)
        .padding(.top, 16)
        .frame(height: 48)
    }

    @ViewBuilder private var stage: some View {
        switch step {
        case 0...2: sampleCard
        case 3: brainstorm
        default: mark
        }
    }

    private var sampleCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("tech")
                    .font(.caption.weight(.medium))
                    .foregroundStyle(Color.flintBlue)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.bulb.opacity(0.25), in: Capsule())
                Spacer()
                Text("Flint")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Text("Wire Cut Planner")
                .font(.headline)
            Text("Cutting wire wastes the ends. Type the lengths you need and see how to cut them.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)

            if opened {
                VStack(alignment: .leading, spacing: 8) {
                    Divider()
                    Text("YOUR APP").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    LabeledContent("Spool", value: "100 ft")
                    LabeledContent("Cuts", value: "40, 35, 20")
                    LabeledContent("Left over", value: "5 ft")
                }
                .transition(.opacity.combined(with: .move(edge: .top)))
            }

            HStack(spacing: 12) {
                Button {
                    withAnimation(.spring(duration: 0.3)) { voted.toggle() }
                    if step == 1 && voted { advanceSoon() }
                } label: {
                    Image(systemName: voted ? "arrow.up.circle.fill" : "arrow.up")
                        .font(voted ? .title3 : .body)
                        .symbolRenderingMode(.palette)
                        .foregroundStyle(voted ? Color.onAccent : Color.flintBlue, Color.bulb)
                        .contentTransition(.symbolEffect(.replace))
                        .frame(width: 44, height: 44)
                        .background {
                            if step == 1 && !voted {
                                Circle()
                                    .stroke(Color.bulb, lineWidth: 2)
                                    .scaleEffect(pulse ? 1.15 : 0.85)
                            }
                        }
                }
                .buttonStyle(.plain)
                // Not .disabled: that greys the arrow once the vote is cast.
                .allowsHitTesting(step == 1)
                .accessibilityLabel("Vote up")

                Text("\(voted ? 13 : 12)")
                    .font(.headline.monospacedDigit())
                    .contentTransition(.numericText(value: voted ? 13 : 12))
                Spacer()
                if step == 2 && !opened {
                    Label("Tap to build", systemImage: "hand.tap")
                        .font(.caption)
                        .foregroundStyle(Color.flintBlue)
                        .opacity(pulse ? 1 : 0.4)
                }
            }
        }
        .padding(16)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.hairline))
        .contentShape(Rectangle())
        .onTapGesture {
            guard step == 2, !opened else { return }
            withAnimation(.spring(duration: 0.4)) { opened = true }
            advanceSoon()
        }
    }

    private static let topics: [String: [String]] = [
        "Trades": ["Pipe schedule digitizer", "Soil volume from one photo", "Permit photo log for HVAC jobs"],
        "Teachers": ["Seating chart that learns who talks", "Field trip permission in one link", "Rubric to comments in a tap"],
        "Pet owners": ["Vet bill splitter for shared dogs", "Walk swap with your neighbours", "Lost cat poster from one photo"],
    ]

    private var brainstorm: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(spacing: 8) {
                ForEach(["Trades", "Teachers", "Pet owners"], id: \.self) { t in
                    Button(t) { pick(t) }
                        .font(.subheadline.weight(.medium))
                        .padding(.horizontal, 16)
                        .frame(height: 40)
                        .foregroundStyle(topic == t ? Color.onAccent : Color.flintBlue)
                        .background(topic == t ? Color.bulb : Color.bulb.opacity(0.25), in: Capsule())
                        .buttonStyle(.plain)
                }
            }
            ForEach(Array((Self.topics[topic ?? ""] ?? []).prefix(shownIdeas).enumerated()), id: \.element) { _, idea in
                HStack(spacing: 12) {
                    Image(systemName: "sparkles").foregroundStyle(Color.flintBlue)
                    Text(idea).font(.subheadline.weight(.medium))
                    Spacer()
                }
                .padding(16)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.hairline))
                .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .frame(minHeight: 260, alignment: .top)
    }

    private func join(register: Bool) {
        appState.authStartsOnRegister = register
        onDone()
        appState.showAuth = true
    }

    private var mark: some View {
        Image("Mark")
            .renderingMode(.template)
            .resizable()
            .scaledToFit()
            .frame(height: 160)
            .foregroundStyle(Color.bulb)
    }

    private var caption: some View {
        let (title, body): (String, String) = switch step {
        case 0: ("New ideas every day", "Flint writes a few each day. People drop theirs in too.")
        case 1: ("Tap the arrow", "The good ones float to the top. Tap again to take your vote back.")
        case 2: ("Build it", "One button turns an idea into a working app you can try. Free account needed.")
        case 3: ("Stuck? Brainstorm", "Pick a topic and it writes three ideas for you.")
        default: ("Join Flint", "Browse for free. An account lets you vote, post and build.")
        }
        return VStack(spacing: 8) {
            Text(title).font(.title2.bold())
            Text(body).font(.body).foregroundStyle(.secondary)
        }
        .multilineTextAlignment(.center)
        .frame(minHeight: 96, alignment: .top)
        .id(step)
        .transition(.opacity)
    }

    @ViewBuilder private var actions: some View {
        if step == lastStep {
            VStack(spacing: 8) {
                if appState.isLoggedIn {
                    Button { onDone() } label: { Text("Start").frame(maxWidth: .infinity) }
                        .buttonStyle(PrimaryButtonStyle())
                } else {
                    Button { join(register: true) } label: { Text("Create account").frame(maxWidth: .infinity) }
                        .buttonStyle(PrimaryButtonStyle())
                    Button("I have an account") { join(register: false) }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Color.flintBlue)
                        .buttonStyle(.plain)
                        .frame(height: 44)
                    Button("Look around first") { onDone() }
                        .buttonStyle(.plain)
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .frame(height: 44)
                }
            }
        } else {
            Button { go(to: step + 1) } label: {
                Text(nextLabel).frame(maxWidth: .infinity).contentTransition(.identity)
            }
                .buttonStyle(PrimaryButtonStyle())
                .disabled(!canAdvance)
        }
    }

    // MARK: - Flow

    private var canAdvance: Bool {
        switch step {
        case 1: voted
        case 2: opened
        case 3: shownIdeas > 0
        default: true
        }
    }

    private var nextLabel: String {
        switch step {
        case 1 where !voted: "Vote to continue"
        case 2 where !opened: "Build the idea"
        case 3 where topic == nil: "Pick a topic"
        default: "Next"
        }
    }

    private func go(to next: Int) {
        withAnimation(.spring(duration: 0.4)) { step = min(next, lastStep) }
    }

    private func advanceSoon() {
        let from = step
        Task {
            try? await Task.sleep(for: .seconds(1.2))
            if step == from { go(to: from + 1) }
        }
    }

    private func pick(_ t: String) {
        topic = t
        shownIdeas = 0
        Task {
            for i in 1...3 {
                try? await Task.sleep(for: .seconds(reduceMotion ? 0 : 0.25))
                withAnimation(.spring(duration: 0.4)) { shownIdeas = i }
            }
        }
    }
}

#Preview {
    TutorialView {}
        .environment(AppState())
        .frame(width: 900, height: 650)
}
