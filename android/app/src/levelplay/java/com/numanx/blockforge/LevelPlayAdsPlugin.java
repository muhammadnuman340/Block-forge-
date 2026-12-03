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
import com.unity3d.mediation.LevelPlay;
import com.unity3d.mediation.LevelPlayAdError;
import com.unity3d.mediation.LevelPlayAdInfo;
import com.unity3d.mediation.LevelPlayAdSize;
import com.unity3d.mediation.LevelPlayConfiguration;
import com.unity3d.mediation.LevelPlayInitError;
import com.unity3d.mediation.LevelPlayInitListener;
import com.unity3d.mediation.LevelPlayInitRequest;
import com.unity3d.mediation.LevelPlayPrivacySettings;
import com.unity3d.mediation.banner.LevelPlayBannerAdView;
import com.unity3d.mediation.banner.LevelPlayBannerAdViewListener;
import com.unity3d.mediation.interstitial.LevelPlayInterstitialAd;
import com.unity3d.mediation.interstitial.LevelPlayInterstitialAdListener;
import com.unity3d.mediation.rewarded.LevelPlayReward;
import com.unity3d.mediation.rewarded.LevelPlayRewardedAd;
import com.unity3d.mediation.rewarded.LevelPlayRewardedAdListener;

/**
 * Ads for Block Forge through Unity LevelPlay (Unity Ads as a bidder). Only compiled when the
 * Gradle property bfAds=true (see android/app/build.gradle), so builds without ads contain no ad
 * SDK. The web side (src/ads.ts) calls it only when ADS_ENABLED is true.
 * Never add the AdMob network to LevelPlay for this app (see docs/GAME-PLAN.md).
 */
@CapacitorPlugin(name = "LevelPlayAds")
public class LevelPlayAdsPlugin extends Plugin {
    private boolean ready = false;
    private String bannerUnit = "";
    private LevelPlayBannerAdView banner;
    private LevelPlayInterstitialAd interstitial;
    private LevelPlayRewardedAd rewarded;
    private PluginCall pendingShow;
    private boolean rewardEarned = false;

    @PluginMethod
    public void initialize(final PluginCall call) {
        String appKey = call.getString("appKey", "");
        final String interstitialUnit = call.getString("interstitialUnit", "");
        final String rewardedUnit = call.getString("rewardedUnit", "");
        bannerUnit = call.getString("bannerUnit", "");
        boolean personalised = Boolean.TRUE.equals(call.getBoolean("personalisedAds", false));
        boolean testSuite = Boolean.TRUE.equals(call.getBoolean("testSuite", false));
        if (appKey == null || appKey.isEmpty()) {
            call.reject("Missing LevelPlay app key");
            return;
        }
        // Consent before start-up: without a yes, networks get no consent and "do not sell".
        LevelPlayPrivacySettings.setGDPRConsent(personalised);
        LevelPlayPrivacySettings.setCCPA(!personalised);
        if (testSuite) {
            LevelPlay.setMetaData("is_test_suite", "enable");
            LevelPlay.setAdaptersDebug(true);
        }
        if (ready) {
            call.resolve();
            return;
        }
        LevelPlay.init(getContext(), new LevelPlayInitRequest.Builder(appKey).build(), new LevelPlayInitListener() {
            @Override
            public void onInitSuccess(LevelPlayConfiguration configuration) {
                ready = true;
                if (interstitialUnit != null && !interstitialUnit.isEmpty()) setUpInterstitial(interstitialUnit);
                if (rewardedUnit != null && !rewardedUnit.isEmpty()) setUpRewarded(rewardedUnit);
                call.resolve();
            }

            @Override
            public void onInitFailed(LevelPlayInitError error) {
                call.reject(error == null ? "LevelPlay failed to start" : error.getErrorMessage());
            }
        });
    }

    /** The player changed their answer in Settings: applies to the next ads. */
    @PluginMethod
    public void setConsent(PluginCall call) {
        boolean personalised = Boolean.TRUE.equals(call.getBoolean("personalisedAds", false));
        LevelPlayPrivacySettings.setGDPRConsent(personalised);
        LevelPlayPrivacySettings.setCCPA(!personalised);
        call.resolve();
    }

    /** Opens LevelPlay's test suite (only works when initialized with testSuite: true). */
    @PluginMethod
    public void openTestSuite(PluginCall call) {
        if (ready) LevelPlay.launchTestSuite(getContext());
        call.resolve();
    }

    private void setUpInterstitial(String unit) {
        interstitial = new LevelPlayInterstitialAd(unit);
        interstitial.setListener(new LevelPlayInterstitialAdListener() {
            @Override
            public void onAdLoaded(LevelPlayAdInfo info) {
            }

            @Override
            public void onAdLoadFailed(LevelPlayAdError error) {
            }

            @Override
            public void onAdDisplayed(LevelPlayAdInfo info) {
            }

            @Override
            public void onAdDisplayFailed(LevelPlayAdError error, LevelPlayAdInfo info) {
                finishShow(false, false);
                interstitial.loadAd();
            }

            @Override
            public void onAdClosed(LevelPlayAdInfo info) {
                finishShow(true, true);
                interstitial.loadAd();
            }
        });
        interstitial.loadAd();
    }

    private void setUpRewarded(String unit) {
        rewarded = new LevelPlayRewardedAd(unit);
        rewarded.setListener(new LevelPlayRewardedAdListener() {
            @Override
            public void onAdLoaded(LevelPlayAdInfo info) {
            }

            @Override
            public void onAdLoadFailed(LevelPlayAdError error) {
            }

            @Override
            public void onAdDisplayed(LevelPlayAdInfo info) {
            }

            @Override
            public void onAdRewarded(LevelPlayReward reward, LevelPlayAdInfo info) {
                rewardEarned = true;
            }

            @Override
            public void onAdDisplayFailed(LevelPlayAdError error, LevelPlayAdInfo info) {
                finishShow(false, false);
                rewarded.loadAd();
            }

            @Override
            public void onAdClosed(LevelPlayAdInfo info) {
                finishShow(true, rewardEarned);
                rewarded.loadAd();
            }
        });
        rewarded.loadAd();
    }

    /** kind: "interstitial" or "rewarded". Resolves { shown, completed } and never rejects. */
    @PluginMethod
    public void showFullScreen(final PluginCall call) {
        final String kind = call.getString("kind", "interstitial");
        final Activity activity = getActivity();
        final boolean isRewarded = "rewarded".equals(kind);
        if (activity == null || !ready || pendingShow != null
                || (isRewarded ? rewarded == null || !rewarded.isAdReady() : interstitial == null || !interstitial.isAdReady())) {
            // Not ready: carry on without an ad, and ask for the next one.
            if (isRewarded && rewarded != null && !rewarded.isAdReady()) rewarded.loadAd();
            if (!isRewarded && interstitial != null && !interstitial.isAdReady()) interstitial.loadAd();
            resolveShow(call, false, false);
            return;
        }
        pendingShow = call;
        rewardEarned = false;
        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (isRewarded) rewarded.showAd(activity);
                else interstitial.showAd(activity);
            }
        });
    }

    private void finishShow(boolean shown, boolean completed) {
        PluginCall call = pendingShow;
        pendingShow = null;
        if (call != null) resolveShow(call, shown, completed);
    }

    /** Banner at the bottom, raised by bottomOffset CSS pixels (the space the page leaves under its ad slot). */
    @PluginMethod
    public void showBanner(final PluginCall call) {
        final double bottomOffset = call.getDouble("bottomOffset", 0.0);
        final Activity activity = getActivity();
        if (activity == null || !ready || bannerUnit == null || bannerUnit.isEmpty()) {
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
                    LevelPlayBannerAdView.Config config = new LevelPlayBannerAdView.Config.Builder()
                            .setAdSize(LevelPlayAdSize.BANNER)
                            .build();
                    banner = new LevelPlayBannerAdView(activity, bannerUnit, config);
                    banner.setBannerListener(new LevelPlayBannerAdViewListener() {
                        @Override
                        public void onAdLoaded(LevelPlayAdInfo info) {
                            notifyBanner(true);
                        }

                        @Override
                        public void onAdLoadFailed(LevelPlayAdError error) {
                            notifyBanner(false);
                        }
                    });
                    ViewGroup root = (ViewGroup) activity.findViewById(android.R.id.content);
                    root.addView(banner, params);
                    banner.loadAd();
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
                notifyBanner(false);
                call.resolve();
            }
        });
    }

    /** Tells the page whether a banner is loaded, so it only makes room when there is an ad. */
    private void notifyBanner(boolean loaded) {
        JSObject state = new JSObject();
        state.put("loaded", loaded);
        notifyListeners("bannerState", state);
    }

    private static void resolveShow(PluginCall call, boolean shown, boolean completed) {
        JSObject result = new JSObject();
        result.put("shown", shown);
        result.put("completed", completed);
        call.resolve(result);
    }
}
