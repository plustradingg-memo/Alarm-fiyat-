package com.niniingilizce.app;

import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.Settings;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Tablette büyütme: sayfanın viewport genişliği dikkate alınsın (index.html başındaki tablet betiği).
        // Telefonlarda sayfa "width=device-width" kullandığı için hiçbir şey değişmez.
        WebView web = getBridge().getWebView();
        WebSettings s = web.getSettings();
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        // Telefonun "yazı boyutu" ayarı sayfayı büyütmesin: ekranlar yazısı ve resmiyle birlikte ekrana göre ölçülür,
        // büyüyen yazı düğmelerden taşıyor ve bazı durakları oynanmaz yapıyordu. iPhone'da da bu ayar uygulamayı etkilemez.
        s.setTextZoom(100);
        // Çalışma kâğıdı: WebView'de window.print() çalışmaz; sayfa NiniPrint.print() ile sistemin yazdırma
        // penceresini açar (yazıcı ya da "PDF olarak kaydet"). WebView yalnızca uygulamanın kendi dosyalarını yükler.
        web.addJavascriptInterface(new PrintBridge(web), "NiniPrint");
        // Karanlıkta dinle (uyku masalı): masal sürerken ekran kapanmasın (kapanırsa ses de durur) ve parlaklık en aza insin.
        web.addJavascriptInterface(new AwakeBridge(), "NiniAwake");
        // İsimsiz kullanım sayıları: emülatörde (derleme testleri) ve Google Play'in yayın öncesi test cihazlarında
        // sayılmasın diye sayfa NiniCihaz.test() ile sorar.
        web.addJavascriptInterface(new CihazBridge(), "NiniCihaz");
    }

    private class CihazBridge {
        @JavascriptInterface
        public boolean test() {
            String fp = Build.FINGERPRINT, m = Build.MODEL, h = Build.HARDWARE, pr = Build.PRODUCT;
            if (fp.startsWith("generic") || fp.contains("emulator") || m.contains("Emulator") || m.contains("Android SDK built for")
                    || m.startsWith("sdk_gphone") || pr.startsWith("sdk") || pr.contains("emulator")
                    || h.equals("goldfish") || h.equals("ranchu")) return true;
            try { return "true".equals(Settings.System.getString(getContentResolver(), "firebase.test.lab")); }
            catch (Exception e) { return false; }
        }
    }

    private class AwakeBridge {
        @JavascriptInterface
        public void keep(final boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void dim(final boolean on) {
            runOnUiThread(() -> {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.screenBrightness = on ? 0.01f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                getWindow().setAttributes(lp);
            });
        }
    }

    private class PrintBridge {
        private final WebView web;
        PrintBridge(WebView web) { this.web = web; }

        @JavascriptInterface
        public void print(final String title) {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                if (pm == null) return;
                String name = (title == null || title.isEmpty()) ? "Nini" : title;
                PrintDocumentAdapter adapter = web.createPrintDocumentAdapter(name);
                pm.print(name, adapter, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            });
        }
    }
}
