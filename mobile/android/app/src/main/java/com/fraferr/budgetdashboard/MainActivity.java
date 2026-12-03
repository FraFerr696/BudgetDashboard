package com.fraferr.budgetdashboard;

import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.util.Collections;

public class MainActivity extends BridgeActivity {

    // Da Android 15 (targetSdk >= 35) l'app è sempre edge-to-edge: la pagina
    // finisce sotto la barra di stato e deve lasciare il margine. Prima no, ma
    // Capacitor riporta comunque --safe-area-inset-top (25px sul Huawei P30,
    // Android 10) e usarlo raddoppierebbe il margine. Dalla pagina non si
    // distinguono i due casi (lo user agent dice sempre "Android 10"), quindi
    // lo dice l'app: window.BUDGET_EDGE_TO_EDGE + classe "edge-to-edge" su <html>,
    // a cui è legato il CSS della navbar e del drawer.
    private static final String FLAG_JS =
        "window.BUDGET_EDGE_TO_EDGE = true;" +
        "if (document.documentElement) document.documentElement.classList.add('edge-to-edge');";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return;

        WebView webView = getBridge().getWebView();
        // Prima degli script della pagina (local-boot.js legge il flag): niente scatti.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(webView, FLAG_JS, Collections.singleton("*"));
        }
        // Rete di sicurezza per ogni pagina, anche la prima, già in caricamento.
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageCommitVisible(WebView view, String url) {
                view.evaluateJavascript(FLAG_JS, null);
            }
        });
    }
}
