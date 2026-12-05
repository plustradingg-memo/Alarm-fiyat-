package com.niniingilizce.app;

import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Tablette büyütme: sayfanın viewport genişliği dikkate alınsın (index.html başındaki tablet betiği).
        // Telefonlarda sayfa "width=device-width" kullandığı için hiçbir şey değişmez.
        WebSettings s = getBridge().getWebView().getSettings();
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
    }
}
