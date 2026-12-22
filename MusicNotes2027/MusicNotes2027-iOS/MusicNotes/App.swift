import UIKit
import WebKit
import AVFoundation

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: nil, sessionRole: session.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = EditorController()
        self.window = window
        window.makeKeyAndVisible()
    }
}

final class EditorController: UIViewController, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private var exportDirectory: URL?
    private weak var scoreEditor: WKWebView?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.09, green: 0.094, blue: 0.106, alpha: 1)
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(ScoreHandler(self), name: "saveScore")
        let editor = WKWebView(frame: .zero, configuration: config)
        scoreEditor = editor
        editor.navigationDelegate = self
        editor.uiDelegate = self
        editor.isOpaque = false
        editor.scrollView.contentInsetAdjustmentBehavior = .never
        editor.scrollView.bounces = false
        editor.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(editor)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            editor.topAnchor.constraint(equalTo: safe.topAnchor),
            editor.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            editor.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            editor.trailingAnchor.constraint(equalTo: safe.trailingAnchor)
        ])
        guard let page = Bundle.main.url(forResource: "index", withExtension: "html") else {
            showMessage("The score editor is missing from this installation.")
            return
        }
        editor.loadFileURL(page, allowingReadAccessTo: page)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.isFileURL == true ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        showMessage(message, completion: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let dialog = UIAlertController(title: "MusicNotes", message: message, preferredStyle: .alert)
        dialog.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        dialog.addAction(UIAlertAction(title: "Remove", style: .destructive) { _ in completionHandler(true) })
        present(dialog, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        let dialog = UIAlertController(title: prompt, message: nil, preferredStyle: .alert)
        dialog.addTextField { field in
            field.text = defaultText
            field.keyboardType = .numberPad
        }
        dialog.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        dialog.addAction(UIAlertAction(title: "OK", style: .default) { [weak dialog] _ in
            completionHandler(dialog?.textFields?.first?.text)
        })
        present(dialog, animated: true)
    }

    private func showMessage(_ text: String, completion: @escaping () -> Void = {}) {
        let alert = UIAlertController(title: "MusicNotes", message: text, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completion() })
        present(alert, animated: true)
    }

    func save(_ body: Any) {
        guard presentedViewController == nil else { return }
        guard let payload = body as? [String: String], let name = payload["name"],
              name == (name as NSString).lastPathComponent, name.count <= 132,
              ["mid", "musicxml", "wav", "musicnotes"].contains((name as NSString).pathExtension),
              let encoded = payload["base64"], let data = Data(base64Encoded: encoded),
              !data.isEmpty else {
            finishExport()
            showMessage("Could not read the score for export.")
            return
        }
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            exportDirectory = directory
            let file = directory.appendingPathComponent(name)
            try data.write(to: file, options: .atomic)
            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = self
            present(picker, animated: true)
        } catch {
            finishExport()
            showMessage("Could not prepare the file. Check available storage and try again.")
        }
    }

    private func finishExport(_ url: URL? = nil) {
        let result = url?.path ?? ""
        scoreEditor?.callAsyncJavaScript("window.musicNotesFileResult?.(path, null)",
            arguments: ["path": result], in: nil, in: .page, completionHandler: nil)
        if let directory = exportDirectory { try? FileManager.default.removeItem(at: directory) }
        exportDirectory = nil
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finishExport() }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        finishExport(urls.first)
    }
}

private final class ScoreHandler: NSObject, WKScriptMessageHandler {
    weak var owner: EditorController?
    init(_ owner: EditorController) { self.owner = owner }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true else { return }
        owner?.save(message.body)
    }
}
