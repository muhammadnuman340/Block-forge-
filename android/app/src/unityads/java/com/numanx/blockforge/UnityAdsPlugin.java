package com.numanx.blockforge;

import android.app.Activity;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.unity3d.ads.IUnityAdsInitializationListener;
import com.unity3d.ads.IUnityAdsLoadListener;
import com.unity3d.ads.IUnityAdsShowListener;
import com.unity3d.ads.UnityAds;
import com.unity3d.ads.UnityAdsShowOptions;
import com.unity3d.ads.metadata.MetaData;
import com.unity3d.services.banners.BannerView;
import com.unity3d.services.banners.UnityBannerSize;

/**
 * Unity Ads bridge for Block Forge. Only compiled when the Gradle property bfUnityAds=true
 * (see android/app/build.gradle), so builds without ads contain no ad SDK at all.
 * The web side (src/ads.ts) calls it only when ADS_ENABLED is true.
 */
@CapacitorPlugin(name = "UnityAds")
public class UnityAdsPlugin extends Plugin {
    private BannerView banner;

    @PluginMethod
    public void initialize(final PluginCall call) {
        String gameId = call.getString("gameId", "");
        boolean testMode = Boolean.TRUE.equals(call.getBoolean("testMode", true));
        boolean personalised = Boolean.TRUE.equals(call.getBoolean("personalisedAds", false));
        if (gameId == null || gameId.isEmpty()) {
            call.reject("Missing Unity game ID");
            return;
        }
        // Consent first: without a yes, Unity serves non-personalised ads only.
        MetaData gdpr = new MetaData(getContext());
        gdpr.set("gdpr.consent", personalised);
        gdpr.commit();
        MetaData privacy = new MetaData(getContext());
        privacy.set("privacy.consent", personalised);
        privacy.commit();
        if (UnityAds.isInitialized()) {
            call.resolve();
            return;
        }
        UnityAds.initialize(getContext(), gameId, testMode, new IUnityAdsInitializationListener() {
            @Override
            public void onInitializationComplete() {
                call.resolve();
            }

            @Override
            public void onInitializationFailed(UnityAds.UnityAdsInitializationError error, String message) {
                call.reject(message == null ? "Unity Ads failed to start" : message);
            }
        });
    }

    /** Banner at the bottom, raised by bottomOffset CSS pixels (the space the web page leaves under its ad slot). */
    @PluginMethod
    public void showBanner(final PluginCall call) {
        final String placementId = call.getString("placementId", "");
        final double bottomOffset = call.getDouble("bottomOffset", 0.0);
        final Activity activity = getActivity();
        if (activity == null || placementId == null || placementId.isEmpty() || !UnityAds.isInitialized()) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                float density = activity.getResources().getDisplayMetrics().density;
                FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                        Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
                params.bottomMargin = Math.round((float) bottomOffset * density);
                if (banner == null) {
                    banner = new BannerView(activity, placementId, new UnityBannerSize(320, 50));
                    ViewGroup root = (ViewGroup) activity.findViewById(android.R.id.content);
                    root.addView(banner, params);
                    banner.load();
                } else {
                    banner.setLayoutParams(params);
                    banner.setVisibility(View.VISIBLE);
                }
                call.resolve();
            }
        });
    }

    @PluginMethod
    public void hideBanner(final PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null || banner == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (banner != null) {
                    ViewGroup parent = (ViewGroup) banner.getParent();
                    if (parent != null) parent.removeView(banner);
                    banner.destroy();
                    banner = null;
                }
                call.resolve();
            }
        });
    }

    /** Loads and shows a full-screen ad. Resolves { shown, completed }; never rejects, so the game goes on. */
    @PluginMethod
    public void showFullScreen(final PluginCall call) {
        final String placementId = call.getString("placementId", "");
        final Activity activity = getActivity();
        if (activity == null || placementId == null || placementId.isEmpty() || !UnityAds.isInitialized()) {
            resolveShow(call, false, false);
            return;
        }
        UnityAds.load(placementId, new IUnityAdsLoadListener() {
            @Override
            public void onUnityAdsAdLoaded(String id) {
                UnityAds.show(activity, id, new UnityAdsShowOptions(), new IUnityAdsShowListener() {
                    @Override
                    public void onUnityAdsShowFailure(String id, UnityAds.UnityAdsShowError error, String message) {
                        resolveShow(call, false, false);
                    }

                    @Override
                    public void onUnityAdsShowStart(String id) {
                    }

                    @Override
                    public void onUnityAdsShowClick(String id) {
                    }

                    @Override
                    public void onUnityAdsShowComplete(String id, UnityAds.UnityAdsShowCompletionState state) {
                        resolveShow(call, true, state == UnityAds.UnityAdsShowCompletionState.COMPLETED);
                    }
                });
            }

            @Override
            public void onUnityAdsFailedToLoad(String id, UnityAds.UnityAdsLoadError error, String message) {
                resolveShow(call, false, false);
            }
        });
    }

    private static void resolveShow(PluginCall call, boolean shown, boolean completed) {
        JSObject result = new JSObject();
        result.put("shown", shown);
        result.put("completed", completed);
        call.resolve(result);
    }
}
