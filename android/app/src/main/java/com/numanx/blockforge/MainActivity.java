package com.numanx.blockforge;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerUnityAdsIfBuilt();
        super.onCreate(savedInstanceState);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    WebView webView = bridge.getWebView();
                    if (webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    /**
     * The Unity Ads plugin only exists in builds made with -PbfUnityAds=true. Look it up by name so
     * builds without ads compile and contain no ad code.
     */
    private void registerUnityAdsIfBuilt() {
        try {
            Class<?> plugin = Class.forName("com.numanx.blockforge.UnityAdsPlugin");
            registerPlugin(plugin.asSubclass(Plugin.class));
        } catch (ClassNotFoundException ignored) {
            // Built without ads
        }
    }
}
