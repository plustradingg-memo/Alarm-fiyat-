import UIKit
import WebKit
import Capacitor

/// Nini: uyku masalı sürerken ekran kendiliğinden kilitlenmesin (kilitlenince uygulama durur, masal yarıda kesilir).
/// Sayfa `window.webkit.messageHandlers.niniAwake.postMessage(true / false)` ile açıp kapatır; Android'deki NiniAwake.keep'in karşılığı.
class NiniViewController: CAPBridgeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        webView?.configuration.userContentController.add(self, name: "niniAwake")
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "niniAwake" else { return }
        let on = (message.body as? Bool) ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            // Sayfaya geri bildirilir: simülatör denemesi köprünün gerçekten çalıştığını buradan görür.
            self.webView?.evaluateJavaScript("window.__niniUyanik = \(UIApplication.shared.isIdleTimerDisabled)", completionHandler: nil)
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
