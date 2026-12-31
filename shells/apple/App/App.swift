import SwiftUI
import UniformTypeIdentifiers
import WebKit

@main
struct BuiltApp: App {
    @State private var page = Page()

    var body: some Scene {
        WindowGroup {
            PageView(page: page)
                .ignoresSafeArea(edges: .bottom)
                #if os(macOS)
                .frame(minWidth: 380, minHeight: 560)
                #endif
                .fileExporter(isPresented: $page.saving, document: page.pdf, contentType: .pdf, defaultFilename: page.pdfName) { _ in }
        }
        #if os(macOS)
        .defaultSize(width: 520, height: 820)
        #endif
    }
}

/// Runs app.html and does the three things a web page cannot do alone: keep its data, get it back, save a PDF.
@MainActor @Observable
final class Page: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate, WKUIDelegate {
    var saving = false
    var pdf: PDFFile?
    var pdfName = "report"

    @ObservationIgnored private(set) lazy var web: WKWebView = {
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "flint")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = self
        view.uiDelegate = self
        let html = Bundle.main.url(forResource: "app", withExtension: "html")!
        view.loadFileURL(html, allowingReadAccessTo: html)
        return view
    }()

    private var file: URL { URL.applicationSupportDirectory.appending(path: "data.json") }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        guard let body = message.body as? [String: String] else { return (nil, "bad message") }
        switch body["type"] {
        case "kept":
            return ((try? String(contentsOf: file, encoding: .utf8)) ?? NSNull(), nil)
        case "keep":
            do {
                try FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
                try Data((body["json"] ?? "null").utf8).write(to: file, options: .atomic)
                return (true, nil)
            } catch { return (nil, error.localizedDescription) }
        case "pdf":
            guard let data = Data(base64Encoded: body["base64"] ?? "") else { return (nil, "bad PDF") }
            pdf = PDFFile(data: data)
            pdfName = body["name"] ?? "report"
            saving = true
            return (true, nil)
        default:
            return (nil, "unknown message")
        }
    }

    /// The page stays inside the app.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        action.request.url?.isFileURL == true || action.request.url?.scheme == "about" ? .allow : .cancel
    }

    #if os(macOS)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.allowedContentTypes = [.image]
        return await panel.begin() == .OK ? panel.urls : nil
    }
    #endif
}

struct PDFFile: FileDocument {
    static let readableContentTypes = [UTType.pdf]
    let data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws { data = configuration.file.regularFileContents ?? Data() }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { FileWrapper(regularFileWithContents: data) }
}

#if os(macOS)
struct PageView: NSViewRepresentable {
    let page: Page
    func makeNSView(context: Context) -> WKWebView { page.web }
    func updateNSView(_ view: WKWebView, context: Context) {}
}
#else
struct PageView: UIViewRepresentable {
    let page: Page
    func makeUIView(context: Context) -> WKWebView { page.web }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
#endif
