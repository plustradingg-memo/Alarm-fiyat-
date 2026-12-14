package com.niniingilizce.app;

import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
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
        // Çalışma kâğıdı: WebView'de window.print() çalışmaz; sayfa NiniPrint.print() ile sistemin yazdırma
        // penceresini açar (yazıcı ya da "PDF olarak kaydet"). WebView yalnızca uygulamanın kendi dosyalarını yükler.
        web.addJavascriptInterface(new PrintBridge(web), "NiniPrint");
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
