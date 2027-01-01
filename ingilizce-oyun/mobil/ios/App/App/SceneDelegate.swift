import UIKit
import WebKit
import Capacitor

/// Nini: uyku masalı sürerken ekran kendiliğinden kilitlenmesin (kilitlenince uygulama durur, masal yarıda kesilir).
/// Sayfa `window.webkit.messageHandlers.niniAwake.postMessage(true / false)` ile açıp kapatır; Android'deki NiniAwake.keep'in karşılığı.
/// Çalışma kâğıdı: WKWebView'de `window.print()` hiçbir şey yapmaz. Sayfa `niniPrint.postMessage("başlık")` ile sistemin yazdırma
/// penceresini açar (Android'deki NiniPrint.print'in karşılığı). `postMessage(false)` pencere açmaz, yalnızca köprünün çalıştığını bildirir.
class NiniViewController: CAPBridgeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        webView?.configuration.userContentController.add(self, name: "niniAwake")
        webView?.configuration.userContentController.add(self, name: "niniPrint")
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "niniPrint" {
            let title = message.body as? String
            DispatchQueue.main.async { self.printSheet(title) }
            return
        }
        guard message.name == "niniAwake" else { return }
        let on = (message.body as? Bool) ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            // Sayfaya geri bildirilir: simülatör denemesi köprünün gerçekten çalıştığını buradan görür.
            self.webView?.evaluateJavaScript("window.__niniUyanik = \(UIApplication.shared.isIdleTimerDisabled)", completionHandler: nil)
        }
    }

    private func printSheet(_ title: String?) {
        guard let web = webView else { return }
        web.evaluateJavaScript("window.__niniYazdir = \(UIPrintInteractionController.isPrintingAvailable)", completionHandler: nil)
        guard let title = title, UIPrintInteractionController.isPrintingAvailable else { return }
        let info = UIPrintInfo(dictionary: nil)
        info.jobName = title
        info.outputType = .general
        let pic = UIPrintInteractionController.shared
        pic.printInfo = info
        pic.printFormatter = web.viewPrintFormatter()
        // iPad'de pencere bir noktadan açılır (balon): "Yazdır" düğmesi ekranın üstündeki çubuktadır.
        if traitCollection.userInterfaceIdiom == .pad {
            pic.present(from: CGRect(x: web.bounds.midX, y: web.safeAreaInsets.top + 70, width: 1, height: 1), in: web, animated: true, completionHandler: nil)
        } else {
            pic.present(animated: true, completionHandler: nil)
        }
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = NiniViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
