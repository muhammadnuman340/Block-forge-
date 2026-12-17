# Block Forge: release steps

Everything here runs on your own computer. This repo's cloud sessions cannot reach
`dl.google.com` (Gradle and the Android SDK), so the Android build has to happen in
Android Studio on your machine.

## 1. Build a signed Android App Bundle (AAB)

You need: Android Studio (current stable), Node.js 22, Git. Android Studio brings its own
JDK and downloads the SDK it needs on the first sync.

### One-time: make an upload key

Play Console uses **Play App Signing**: Google keeps the key that signs the app on phones,
and you sign uploads with your own *upload key*. If you lose the upload key, Play support
can reset it, but keep two backups anyway (for example a password manager and a USB stick).

In a terminal, outside the repo folder:

```bash
keytool -genkeypair -v -keystore block-forge-upload.jks -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000
```

`keytool` is in Android Studio's JDK if it is not on your PATH:
`"<Android Studio>/jbr/bin/keytool"` (Windows: `jbr\bin\keytool.exe`).

Then create `android/keystore.properties` (it is in `.gitignore`, never commit it):

```properties
storeFile=/full/path/to/block-forge-upload.jks
storePassword=your-store-password
keyAlias=upload
keyPassword=your-key-password
```

`android/app/build.gradle` already reads this file (or the `BF_UPLOAD_*` environment
variables) and signs release builds with it.

### Every release

```bash
git pull
npm ci
npx tsc --noEmit && npm test       # should end with "fail 0"
npm run build                      # makes dist/
npx cap sync android               # copies dist/ and plugins into android/
npx cap open android               # opens Android Studio
```

In Android Studio:

1. Wait for **Gradle sync** to finish (first time takes a few minutes).
2. Raise the version in `android/app/build.gradle`: `versionCode` must go up by at least 1
   for every upload (1 → 2 → 3); `versionName` is what players see ("1.0.0", "1.0.1").
3. **Build → Generate Signed App Bundle or APK → Android App Bundle → Next**. Choose
   `block-forge-upload.jks`, alias `upload`, your passwords → **release** → **Create**.
   Or, in Android Studio's terminal: `cd android` then `./gradlew bundleRelease`
   (Windows: `gradlew.bat bundleRelease`).
4. The file is `android/app/build/outputs/bundle/release/app-release.aab`.

Check it before uploading:

- Install a release build on your phone: **Build → Generate Signed App Bundle or APK → APK**,
  same key, then drag the APK onto a connected phone (or `adb install -r app-release.apk`).
  Run the phone checklist below on it.
- In Play Console, upload the AAB to **Testing → Internal testing** first. Play shows any
  problem (version code, target API, permissions) before you send it to production.

Project facts Play will ask about: package `com.numanx.blockforge`, min SDK 24, target
SDK 36, permissions: INTERNET only (the Capacitor framework adds it; the game sends nothing).
Play Console answers for Data safety are in `store-assets/data-safety.md`.

## What's new in 1.7.0 (versionCode 9)

Text for Play Console, "Release notes" (under 500 characters):

```
Fairer pieces: crowded boards get pieces that can still fit (Daily and Weekly stay the same for everyone).
Saved games now keep your Campaign stage and moves, and game over counts your Hold piece.
Fixed: undo right after a Campaign win, and two-finger drags.
Campaign stages rebalanced; Zen coins capped at 500 a game.
The back button on the main menu now leaves the game, like other apps.
Your saved games and best scores carry over.
```

## What's new in 1.6.0 (versionCode 8)

Text for Play Console, "Release notes" (under 500 characters):

```
Three new Campaign obstacles: hourglasses give you 3 extra moves, dynamite blasts the squares around it, and locks only open when you clear their key.
New stage twists: Blast zone and Locked.
Three-star goals in the later worlds are measured again for the new obstacles.
Your saved games and best scores carry over.
```

## What's new in 1.5.0 (versionCode 7)

Text for Play Console, "Release notes" (under 500 characters):

```
Two chests at the end of every Campaign world: 20 stars open the star chest (coins and a tool), 30 open the gold chest (more coins and gems).
Beat a boss and see the world you just opened; the map then moves on to it.
Home tells you when a chest is ready, and one tap takes you to it.
Your saved games and best scores carry over.
```

## What's new in 1.4.0 (versionCode 6)

Text for Play Console, "Release notes" (under 500 characters):

```
Two new obstacles: balloons that pop when you place a piece next to them, and steel that takes three clears.
New stage twists: Balloon party and Steel yard.
A richer Campaign map: 3D trees, rocks and crystals along the road, a castle at every boss stage and drifting clouds.
Pictures load ahead, so nothing pops in late.
Your saved games and best scores carry over.
```

## What's new in 1.3.0 (versionCode 5)

Text for Play Console, "Release notes" (under 500 characters):

```
New Campaign map: 40 worlds of 10 stages, each its own land, and you can replay any cleared stage for more stars.
New obstacles: crates with coins, bombs that count down and vines that grow, next to stone and ice.
100 Puzzle lab puzzles with a free undo.
Scores are smaller and count up in colour, with "New best" when you beat yours.
Cleaner game screen: no boxes around the tools.
Your saved games and best scores carry over.
```

The app icon has not changed in this version (the new logo comes later).

## 2. Host the privacy policy

Play needs a public URL for `public/privacy.html`. The page is self-contained (no
external scripts or fonts) and uses relative links, so it works at any address.

Options (nothing is deployed until you choose one):

| Option | URL you would get | Notes |
| --- | --- | --- |
| GitHub Pages from this repo | `https://muhammadnuman340.github.io/Block-forge-/privacy.html` | Free, the repo is already public. In use: `.github/workflows/privacy-pages.yml` publishes only the policy, its icon and fonts on every change to them in main. Turn on once: Settings → Pages → Source: GitHub Actions. |
| Netlify | `https://<site-name>.netlify.app/privacy.html` | Free. Drag the two files into a new site, or connect the repo. |
| numanxstudio.com | `https://numanxstudio.com/block-forge/privacy` | Best long-term address, matches the contact link in the policy. |

Whichever you pick, the policy's own text does not change. If you add ads or purchases
later, update the page first (section 4).

## 3. Real-phone test checklist

Test the signed release build on at least one real Android phone, ideally a cheap or
older one as well. Tick each line.

**Vibration (haptics)**
- [ ] Placing a piece gives a light tap; clearing 2+ lines a stronger one; game over a distinct buzz.
- [ ] Settings → Audio and controls → *Touch vibration* off stops the taps; *Haptic intensity* changes their strength.
- [ ] Phone on silent or with system "Touch feedback" off: note what happens (Android may mute app vibration).

**Share sheet**
- [ ] Game over → *Share score* opens the Android share sheet with a 1200×630 image.
- [ ] Sharing to WhatsApp, Gmail and Save to Files each works; the image looks right.
- [ ] Profile → Share works the same way.
- [ ] Cancelling the share sheet returns to the game with no error.

**Backup**
- [ ] Settings → Progress and privacy → *Back up progress* opens the share sheet with a `.json` file; save it to Files or Drive and check it opens.
- [ ] Settings → Progress and privacy → Restore from backup → Choose file: pick the backup, check
      the date and coins it shows, tap Restore. The game restarts with that progress and saved games.
- [ ] *Reset progress* asks first, then really clears coins, bests and missions.

**Drag smoothness**
- [ ] Dragging feels smooth at all three *Drag response* settings (Smooth / Fast / Instant).
- [ ] The piece sits above your finger, not under it, and lands where the preview shows.
- [ ] No stutter when lines clear, on a low-end phone too. Try with *Battery saver* on.
- [ ] Fast repeated drags (10 in a row) never leave a piece stuck or invisible.

**Everything else**
- [ ] Works in airplane mode from a cold start.
- [ ] Blitz runs the full 3:00 and ends with "Time's up" (this was broken before 29 Nov).
- [ ] Leave mid-game (home button), come back: game is still there. Kill the app, reopen: *Resume game* continues the same board.
- [ ] Music stops when the app is in the background and comes back on return.
- [ ] Android back button: closes dialogs first, then returns to the menu, never exits mid-game without asking.
- [ ] Notch and gesture bar: nothing hidden behind them; bottom nav is reachable.
- [ ] Android font size set to largest: text still fits, nothing overlaps.
- [ ] TalkBack on: menu buttons and board cells are announced.
- [ ] App icon and splash look right on the home screen and in recent apps.
- [ ] Store → Token shop: play Token hunt, earn tokens, buy a ticket, enter the weekly tournament with it.

## 4. When you add ads or in-app purchases

**Already prepared (ads are off):**

- Ads go through **Unity LevelPlay** with **Unity Ads** as the network (Unity says direct Unity Ads
  integrations may earn less from 1 April 2026). Never add the AdMob network: that account is not
  available.
- `src/ads.ts`: `ADS_ENABLED = false` and `LEVELPLAY` settings (app key and three ad unit IDs empty,
  test suite on). A 320×50 banner, an interstitial every 3 finished games (never during play) and
  rewarded hooks (continue, hint, double coins; not shown in the game yet).
- Banners **only on the menu (above the bottom bar) and the game-over screen, never during play**
  (`BANNER_PLACEMENTS` in `src/ads.ts`). A banner is asked for only when ads are on and the phone is
  **online**, and the space appears only once an ad has actually loaded: offline, or with no ad to
  show, the screens look exactly as they do without ads. If banners earn too little in LevelPlay's
  reports, set `BANNER_PLACEMENTS = []`: no banner space anywhere, interstitials and rewarded ads
  unchanged. To preview the layout without ads, set `window.__BF_AD_PREVIEW = true` in a test.
- Native plugin `android/app/src/levelplay/java/com/numanx/blockforge/LevelPlayAdsPlugin.java`
  (Capacitor plugin "LevelPlayAds"): starts LevelPlay with consent, loads the interstitial and
  rewarded ads ahead of time so they show at once (or are skipped if not ready), shows the banner,
  and can open LevelPlay's test suite. It and the SDKs (`com.unity3d.ads-mediation:mediation-sdk:9.8.0`
  and `unityads-adapter:5.16.0`, which brings Unity Ads 4.21.0) are only built when `bfAds=true`
  in `android/gradle.properties`; it is `false`, so 1.0 has no ad SDK and no advertising-ID
  permission. MainActivity registers the plugin by name only if it was built.
- Consent prompt (`src/game/AdConsentPrompt.tsx`, `src/adConsent.ts`): when ads are on, the first
  launch asks "May our ad partners (Unity LevelPlay and Unity Ads) use data from this device…?"
  with two equal buttons, **No, thanks** and **Yes, personalise**, and a privacy policy link. No ad
  SDK starts until it is answered. A "no" still shows ads, non-personalised (GDPR consent = no,
  CCPA "do not sell" = yes). Settings → Progress and privacy → **Personalised ads** changes it any
  time and tells LevelPlay at once. The answer is stored on the device with a version
  (`CONSENT_VERSION`); raise it to ask everyone again if the partners or wording change. While ads
  are off the prompt never shows and Settings keeps "No ads / Ad-free".
- Checked in the cloud session: the plugin compiles against the real LevelPlay 9.8.0 classes.
  It has not run on a phone yet.

**Switching ads on (in this order):**

- [ ] In the LevelPlay dashboard (unity.com → Grow → LevelPlay): add the Android app, add Unity Ads as
      the network (bidding), create banner, interstitial and rewarded ad units. Copy the app key and
      the three ad unit IDs into `LEVELPLAY` in `src/ads.ts`. Register your phone as a test device.
- [ ] Check LevelPlay's adapter compatibility table: mediation SDK 9.8.0 with Unity Ads adapter 5.16.0.
      If the table says otherwise, change the two versions in `android/app/build.gradle`.
- [ ] Set `bfAds=true` in `android/gradle.properties`, then `npx cap sync android` and a Gradle sync
      in Android Studio (it downloads the SDKs).
- [ ] Set `ADS_ENABLED = true` in `src/ads.ts`, build, and test on a real phone: the banner sits just
      above the menu's bottom bar and under the game-over card, never during play; in airplane mode
      no banner space appears; an interstitial shows after every 3rd game, never mid-game. The test suite can be opened from
      the plugin (`openTestSuite`) while `testSuite` is true.
- [ ] After a few weeks, compare banner income with interstitials in LevelPlay. If banners earn little,
      set `BANNER_PLACEMENTS = []`.
- [ ] Check the consent prompt on a phone (first launch, then Settings → Personalised ads). If you
      add another ad network to LevelPlay, add it to `AD_PARTNERS` and raise `CONSENT_VERSION`.
- [ ] Before EU/UK release, check whether Google Play needs a certified consent tool (CMP) for your
      setup; the built-in prompt covers LevelPlay's GDPR/CCPA flags but is not IAB TCF certified.
- [ ] Privacy policy: copy `docs/privacy-with-ads.html` over `public/privacy.html`, fill in the date
      at the top, and update the hosted copy at the same time.
- [ ] Data safety: answer the Play form with `store-assets/data-safety-with-ads.md` (check it
      against Unity's current tables), declare the advertising ID, set "Contains ads" to Yes, and
      keep the target audience 13+.
- [ ] Every item below (texts that promise no ads).
- [ ] Set `LEVELPLAY.testSuite = false` only in the release build you upload.

Do these in the same release that adds them, before it goes to production.

**Privacy and Play Console**
- [ ] `public/privacy.html`: replace "What the game sends over the internet: Nothing" with
      exactly what the ad network (Unity Ads) and Google Play billing collect, link their
      policies, update the *Effective* date, and re-host the page.
- [ ] `store-assets/data-safety.md` and the Play Console Data safety form: device IDs,
      ad interactions, purchase history, as the SDKs document them.
- [ ] Play Console: set "Contains ads" to Yes; add in-app products before turning on the store.
- [ ] EU/UK consent prompt before any personalised ads (Unity's consent API or a CMP).
      Google UMP is part of AdMob, which this project does not use.

**Texts that promise no ads** (remove or reword each)
- [ ] Menu footer: "No ads, no tracking, saved on this device" (`src/MainMenuUltra.tsx`).
- [ ] Menu Store tile subtitle "Ad-free" (`src/MainMenuUltra.tsx`).
- [ ] Settings "100% Ad-Free" (`src/SettingsSystem.tsx`).
- [ ] Inbox privacy note "No accounts, no ads, no tracking" (`src/AdditionalFeatureViews.tsx`).
- [ ] Store footer "No real money" (`src/PremiumShop.tsx`) once purchases exist.
- [ ] `README.md` and `store-assets/README.md` short description ("Offline, no account" stays true; drop any "no ads").
- [ ] Search the repo: `grep -rni "ad-free\|no ads\|no real money" src public store-assets README.md`.

**Code and tests**
- [ ] Build the real-money items with Google Play billing, then set
      `REAL_MONEY_STORE_ENABLED = true` in `src/PremiumShop.tsx`. There are no real-money
      screens in the code now (the old mock ones were removed), so they are new work.
- [ ] Update the tests that pin the current promises:
      `src/__tests__/phase10.test.ts` (asserts "100% Ad-Free" in Settings),
      `src/__tests__/phase6b.test.ts` (forbids ad flow strings),
      `src/__tests__/phase11.test.ts` (asserts the real-money switch is off).
- [ ] Use test ad units during development; never click your own live ads.
