import AuthenticationServices
import CryptoKit
import LocalAuthentication
import SwiftUI

/// Sign in or join. One file for iPhone and Mac.
struct AuthSheet: View {
    @Environment(AppState.self) private var appState
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dismiss) private var dismiss
    @Environment(\.webAuthenticationSession) private var browser

    private enum Field { case username, email, password }

    // Apple draws its button 30 points high on the Mac whatever it is asked for, so the rest there is sized to match.
    #if os(macOS)
    private enum Size { static let button = 30.0, label = 13.0, row = 40.0, tap = 28.0, submit = 16.0, gap = 18.0, top = 28.0 }
    #else
    private enum Size { static let button = 50.0, label = 19.0, row = 52.0, tap = 44.0, submit = 26.0, gap = 24.0, top = 40.0 }
    #endif

    @State private var joining = false
    @State private var username = ""
    @State private var email = ""
    @State private var password = ""
    @State private var showPassword = false
    @FocusState private var focus: Field?

    private var canSubmit: Bool {
        !username.isEmpty && password.count >= (joining ? 6 : 1) && !appState.isLoading
    }

    var body: some View {
        ScrollView {
            VStack(spacing: Size.gap) {
                header
                VStack(spacing: 12) {
                    apple
                    google
                    #if os(iOS)
                    biometrics
                    #endif
                }
                HStack(spacing: 12) {
                    line
                    Text("or").font(.footnote).foregroundStyle(.secondary)
                    line
                }
                fields
                if let error = appState.error {
                    Label(error, systemImage: "exclamationmark.triangle.fill")
                        .font(.footnote)
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                submitButton
                footer
            }
            .padding(.horizontal, 24)
            .padding(.top, Size.top)
            .padding(.bottom, 24)
            .frame(maxWidth: 440)
            .frame(maxWidth: .infinity)
        }
        .scrollBounceBehavior(.basedOnSize)
        .background(Color.paper)
        .overlay(alignment: .topTrailing) {
            Button {
                appState.error = nil
                dismiss()
            } label: {
                Image(systemName: "xmark.circle.fill")
                    .font(.title)
                    .symbolRenderingMode(.hierarchical)
                    .foregroundStyle(.secondary)
                    .frame(width: 44, height: 44)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Close")
            .keyboardShortcut(.cancelAction)
            .padding(12)
        }
        #if os(macOS)
        .frame(width: 400, height: 610)
        #endif
        .onAppear {
            joining = appState.authStartsOnRegister
            appState.authStartsOnRegister = false
        }
    }

    private var header: some View {
        VStack(spacing: 12) {
            ZStack {
                Image("SplashStone").resizable().foregroundStyle(Color.primary)
                Image("SplashFire").resizable().foregroundStyle(Color.blue)
                    .shadow(color: .blue.opacity(0.5), radius: 12)
            }
            .frame(width: 96, height: 96)
            .accessibilityHidden(true)
            Text(joining ? "Join Flint" : "Welcome back")
                .font(.largeTitle.bold())
            Text(joining ? "Post ideas, vote, and turn one into an app." : "Sign in to post, vote and build.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        }
    }

    private var apple: some View {
        SignInWithAppleButton(.continue) { request in
            request.requestedScopes = [.email, .fullName]
        } onCompletion: { result in
            Task { await appState.handleAppleSignIn(result: result) }
        }
        .signInWithAppleButtonStyle(colorScheme == .dark ? .white : .black)
        .id(colorScheme)   // the button never restyles itself
        .frame(height: Size.button)
        .clipShape(Capsule())
    }

    private var google: some View {
        Button {
            Task { await appState.signInWithGoogle(browser) }
        } label: {
            HStack(spacing: 8) {
                Image("Google").resizable().frame(width: Size.label, height: Size.label)
                Text("Continue with Google").font(.system(size: Size.label, weight: .medium))
            }
            .foregroundStyle(Color.primary)
            .frame(maxWidth: .infinity, minHeight: Size.button)
            .background(Color.card, in: Capsule())
            .overlay(Capsule().strokeBorder(Color.hairline))
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .disabled(appState.isLoading)
    }

    #if os(iOS)
    @ViewBuilder private var biometrics: some View {
        let type = appState.biometricBiometryType()
        if !joining, type != .none, appState.hasSavedBiometricCredentials() {
            Button {
                Task { await appState.biometricLogin() }
            } label: {
                Label(type == .faceID ? "Sign in with Face ID" : "Sign in with Touch ID", systemImage: type == .faceID ? "faceid" : "touchid")
                    .fontWeight(.medium)
                    .frame(maxWidth: .infinity, minHeight: 50)
                    .background(Color.blue.opacity(0.12), in: Capsule())
            }
        }
    }
    #endif

    private var line: some View {
        Rectangle().frame(height: 1).foregroundStyle(.quaternary)
    }

    private var fields: some View {
        VStack(spacing: 0) {
            row("person") {
                TextField("Username", text: $username)
                    .focused($focus, equals: .username)
                    .onSubmit { focus = joining ? .email : .password }
                    #if os(iOS)
                    .textContentType(.username)
                    .submitLabel(.next)
                    #endif
            }
            if joining {
                Divider().padding(.leading, 52)
                row("envelope") {
                    TextField("Email (optional)", text: $email)
                        .focused($focus, equals: .email)
                        .onSubmit { focus = .password }
                        #if os(iOS)
                        .textContentType(.emailAddress)
                        .keyboardType(.emailAddress)
                        .submitLabel(.next)
                        #endif
                }
            }
            Divider().padding(.leading, 52)
            row("lock") {
                Group {
                    if showPassword {
                        TextField("Password", text: $password)
                    } else {
                        SecureField("Password", text: $password)
                    }
                }
                .focused($focus, equals: .password)
                .onSubmit { submit() }
                #if os(iOS)
                .textContentType(joining ? .newPassword : .password)
                .submitLabel(.go)
                #endif
                Button {
                    showPassword.toggle()
                } label: {
                    Image(systemName: showPassword ? "eye.slash" : "eye")
                        .foregroundStyle(.secondary)
                        .frame(width: Size.tap, height: Size.tap)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(showPassword ? "Hide password" : "Show password")
            }
        }
        .autocorrectionDisabled()
        #if os(iOS)
        .textInputAutocapitalization(.never)
        #endif
        .textFieldStyle(.plain)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Color.hairline))
    }

    private func row(_ icon: String, @ViewBuilder _ content: () -> some View) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .foregroundStyle(Color.blue)
                .frame(width: 24)
                .accessibilityHidden(true)
            content()
        }
        .padding(.leading, 16)
        .padding(.trailing, 8)
        .frame(minHeight: Size.row)
    }

    private var submitButton: some View {
        VStack(spacing: 8) {
            Button(action: submit) {
                Group {
                    if appState.isLoading {
                        ProgressView().controlSize(.small)
                    } else {
                        Text(joining ? "Create account" : "Sign in")
                    }
                }
                .frame(maxWidth: .infinity, minHeight: Size.submit)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(!canSubmit)
            .keyboardShortcut(.defaultAction)
            if joining, !password.isEmpty, password.count < 6 {
                Text("Your password needs at least 6 characters.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private var footer: some View {
        VStack(spacing: 12) {
            Button {
                withAnimation(.snappy) { joining.toggle() }
                appState.error = nil
            } label: {
                Text(joining ? "Have an account? **Sign in**" : "New to Flint? **Create an account**")
                    .frame(minHeight: Size.tap)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .foregroundStyle(Color.blue)
            if joining {
                Text("By joining you agree to the [Terms](https://flint.jaybulb.com/tos.html).")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private func submit() {
        guard canSubmit else { return }
        focus = nil
        Task {
            if joining {
                await appState.register(username: username, email: email.isEmpty ? nil : email, password: password)
            } else {
                await appState.login(username: username, password: password)
            }
        }
    }
}

/// Google's sign-in page in the system browser. Gives back Google's signed token, or nil if the person closed it.
@MainActor
enum GoogleSignIn {
    // The shared iPhone and Mac client. Public, with no secret: the code only works with this run's verifier.
    private static let client = "337798947774-5r4r4ac0f7l10ctimfcig7v8t38ddq4d"
    private static let scheme = "com.googleusercontent.apps." + client

    struct Failed: LocalizedError { let errorDescription: String? = "Google sign-in did not work. Try again." }

    static func token(_ browser: WebAuthenticationSession) async throws -> String? {
        let verifier = random(), state = random()
        var page = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        page.queryItems = [
            .init(name: "client_id", value: client + ".apps.googleusercontent.com"),
            .init(name: "redirect_uri", value: scheme + ":/oauth2redirect"),
            .init(name: "response_type", value: "code"),
            .init(name: "scope", value: "openid email profile"),
            .init(name: "prompt", value: "select_account"),
            .init(name: "state", value: state),
            .init(name: "code_challenge", value: base64url(Data(SHA256.hash(data: Data(verifier.utf8))))),
            .init(name: "code_challenge_method", value: "S256"),
        ]
        let back: URL
        do {
            back = try await browser.authenticate(using: page.url!, callbackURLScheme: scheme)
        } catch let error as ASWebAuthenticationSessionError where error.code == .canceledLogin {
            return nil
        }
        let reply = URLComponents(url: back, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func value(_ name: String) -> String? { reply.first { $0.name == name }?.value }
        guard value("state") == state, let code = value("code") else { throw Failed() }

        var form = URLComponents()
        form.queryItems = [
            .init(name: "code", value: code),
            .init(name: "client_id", value: client + ".apps.googleusercontent.com"),
            .init(name: "redirect_uri", value: scheme + ":/oauth2redirect"),
            .init(name: "grant_type", value: "authorization_code"),
            .init(name: "code_verifier", value: verifier),
        ]
        var request = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.httpBody = Data((form.percentEncodedQuery ?? "").replacingOccurrences(of: "+", with: "%2B").utf8)
        struct Reply: Decodable { let id_token: String? }
        let (data, _) = try await URLSession.shared.data(for: request)
        guard let token = try? JSONDecoder().decode(Reply.self, from: data).id_token else { throw Failed() }
        return token
    }

    private static func random() -> String {
        base64url(SymmetricKey(size: .bits256).withUnsafeBytes { Data($0) })
    }

    private static func base64url(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}

#Preview("Sign in") {
    AuthSheet().environment(AppState())
}

#Preview("Join, dark") {
    let state = AppState()
    state.authStartsOnRegister = true
    return AuthSheet().environment(state).preferredColorScheme(.dark)
}
