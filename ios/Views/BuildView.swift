import SwiftUI
import WebKit

/// Build it: a picture while the model works, then the working page inside a device frame.
/// Shared by both apps.
struct BuildSection: View {
    @Environment(AppState.self) private var appState
    let postId: String

    @State private var html: String?
    @State private var picture: Image?
    @State private var share: URL?
    @State private var building = false
    @State private var error: String?
    @State private var device = Device.iphone

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let picture {
                picture.resizable().scaledToFit()
                    .frame(maxWidth: 160)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
                    .frame(maxWidth: .infinity)
                    .accessibilityHidden(true)
            }
            if let html {
                Picker("Device", selection: $device) {
                    ForEach(Device.allCases) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)
                .labelsHidden()
                DeviceFrame(device: device, html: html)
                if let share {
                    ShareLink("Share this app", item: share)
                        .frame(maxWidth: .infinity)
                }
            }
            if let error {
                Text(error).font(.callout).foregroundStyle(.red)
            }
            Button {
                guard appState.isLoggedIn else { appState.showAuth = true; return }
                Task { await build() }
            } label: {
                HStack(spacing: 8) {
                    if building { ProgressView().controlSize(.small) }
                    Text(building ? "Building, about a minute" : html == nil ? "Build it" : "Build it again")
                }
                .frame(maxWidth: .infinity, minHeight: 28)
            }
            .buttonStyle(PrimaryButtonStyle())
            .disabled(building)
            .frame(maxWidth: 360)
            .frame(maxWidth: .infinity)
            if !appState.isLoggedIn {
                Text("Free to browse. Building needs an account.")
                    .font(.footnote).foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity)
            }
        }
    }

    private func build() async {
        building = true
        error = nil
        defer { building = false }
        // The picture is a nicety: if it fails, the build carries on without it.
        async let art: Void = drawPicture()
        do {
            let made = try await call("build")
            html = made.html
            share = made.share.flatMap { URL(string: "https://flint.jaybulb.com/try?k=\($0)") }
        } catch {
            self.error = error.localizedDescription
        }
        await art
    }

    private func drawPicture() async {
        guard let url = try? await call("picture").image,
              let data = Data(base64Encoded: String(url.drop { $0 != "," }.dropFirst())) else { return }
        #if os(macOS)
        if let image = NSImage(data: data) { picture = Image(nsImage: image) }
        #else
        if let image = UIImage(data: data) { picture = Image(uiImage: image) }
        #endif
    }

    private struct Reply: Decodable { var html: String?; var image: String?; var share: String?; var error: String? }
    private struct Failed: LocalizedError { let errorDescription: String? }

    private func call(_ type: String) async throws -> Reply {
        var request = URLRequest(url: URL(string: "https://melete.jaybulb.com/api/ai?type=\(type)")!, timeoutInterval: 150)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(SparkAPI.shared.loadToken() ?? "")", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["id": postId])
        let (data, response) = try await URLSession.shared.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if status == 401 {
            NotificationCenter.default.post(name: SparkAPI.unauthorizedNotification, object: nil)
        }
        let reply = try? JSONDecoder().decode(Reply.self, from: data)
        guard status == 200, let reply else { throw Failed(errorDescription: reply?.error ?? "That did not work. Try again.") }
        return reply
    }
}

enum Device: String, CaseIterable, Identifiable {
    case iphone = "iPhone", ipad = "iPad", mac = "Mac"
    var id: String { rawValue }
    /// Screen width in points, so the page lays out as it would on the device.
    var points: CGFloat { switch self { case .iphone: 390; case .ipad: 768; case .mac: 1100 } }
    var aspect: CGFloat { switch self { case .iphone: 9 / 19.5; case .ipad: 3 / 4; case .mac: 16 / 10 } }
    var width: CGFloat { switch self { case .iphone: 260; case .ipad: 360; case .mac: 560 } }
    var radius: CGFloat { switch self { case .iphone: 40; case .ipad: 24; case .mac: 10 } }
}

private struct DeviceFrame: View {
    let device: Device
    let html: String

    var body: some View {
        VStack(spacing: 0) {
            if device == .mac {
                HStack(spacing: 8) {
                    ForEach([Color.red, .yellow, .green], id: \.self) { Circle().fill($0).frame(width: 10, height: 10) }
                    Spacer()
                }
                .padding(8)
                .accessibilityHidden(true)
            }
            GeometryReader { space in
                HTMLView(html: html, zoom: space.size.width / device.points)
            }
            .aspectRatio(device.aspect, contentMode: .fit)
            .background(.white)
            .clipShape(RoundedRectangle(cornerRadius: device == .mac ? 0 : device.radius - 8))
        }
        .padding(device == .mac ? 0 : 8)
        .background(Color(white: device == .mac ? 0.2 : 0.05), in: RoundedRectangle(cornerRadius: device.radius))
        .clipShape(RoundedRectangle(cornerRadius: device.radius))
        .frame(maxWidth: device.width)
        .frame(maxWidth: .infinity)
    }
}

/// The page is model output made from text strangers wrote. It gets no storage, no network and
/// no way to leave, and nothing in the app listens to it.
private struct HTMLView {
    let html: String
    let zoom: CGFloat

    final class Guard: NSObject, WKNavigationDelegate {
        var loaded = ""
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            action.request.url?.scheme == "about" ? .allow : .cancel
        }
    }

    func makeCoordinator() -> Guard { Guard() }

    @MainActor private func make(_ context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        return view
    }

    @MainActor private func update(_ view: WKWebView, _ context: Context) {
        if zoom > 0 { view.pageZoom = zoom }
        guard context.coordinator.loaded != html else { return }
        context.coordinator.loaded = html
        let policy = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:\">"
        var page = html
        if let doctype = page.range(of: "<!doctype[^>]*>", options: [.regularExpression, .caseInsensitive]) {
            page.insert(contentsOf: policy, at: doctype.upperBound)
        } else {
            page = policy + page
        }
        view.loadHTMLString(page, baseURL: nil)
    }
}

#if os(macOS)
extension HTMLView: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView { make(context) }
    func updateNSView(_ view: WKWebView, context: Context) { update(view, context) }
}
#else
extension HTMLView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { make(context) }
    func updateUIView(_ view: WKWebView, context: Context) { update(view, context) }
}
#endif

#Preview {
    VStack(spacing: 16) {
        DeviceFrame(device: .iphone, html: "<!doctype html><body style='font:17px -apple-system;padding:24px'><h1>Pizza Math</h1><p>12 people: order 5 pizzas.</p></body>")
        BuildSection(postId: "preview")
    }
    .padding(24)
    .frame(width: 420)
    .environment(AppState())
}
