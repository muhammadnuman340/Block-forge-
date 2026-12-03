# Google Play Data safety answers: version with ads

Use these instead of `data-safety.md` in the **same release** that turns ads on
(`bfAds=true`, `ADS_ENABLED = true`), together with `docs/privacy-with-ads.html` as the
privacy policy. Based on Unity's own disclosures for Unity Ads and LevelPlay; before you
submit, compare each row with Unity's current pages for the SDK versions in
`android/app/build.gradle` (links at the end), because Unity updates them per version.

**Contains ads:** Yes.

| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | **Yes** (through the Unity ad SDKs) |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (Unity states its SDKs encrypt data in transit) |
| Do you provide a way for users to request that their data is deleted? | **Yes**: game data with Settings → Progress and privacy → Reset progress; ad data through Unity's privacy request options (linked in the privacy policy) |

| Data type | Collected | Shared | Optional? | Purposes |
| --- | --- | --- | --- | --- |
| Device or other IDs (advertising ID, app set ID) | Yes | Yes | Required for ads (personalisation is optional) | Advertising or marketing, Analytics, Fraud prevention, security and compliance |
| App interactions (views and taps inside ads only, not gameplay) | Yes | Yes | Required for ads | Advertising or marketing, Analytics |
| Diagnostics (ad SDK performance) | Yes | Yes | Required for ads | App functionality, Analytics |
| Approximate location (derived from IP address) | Check Unity's current table | | | |
| Name, email, phone, precise location, contacts, files, photos | No | No | | |

Not collected by Block Forge itself: game progress, scores, player name and settings stay on
the device. Battery level is read on the device only and never sent.

Also in Play Console when ads go on:
- **Advertising ID** declaration: Yes, the app uses the advertising ID (for ads), because the
  Unity SDK adds the `AD_ID` permission when `bfAds=true`.
- **Target audience:** keep it 13 and older. A target audience that includes children needs
  Families-compliant ad settings (no advertising ID, no personalised ads), which this setup does
  not use.

Sources (check before submitting):
- Unity Ads: https://docs.unity.com/grow/ads/privacy/google-data-safety
- LevelPlay: https://docs.unity.com/grow/levelplay/platform/legal-resources/google-data-safety-questionnaire
- Unity player privacy policy: https://unity.com/legal/game-player-and-app-user-privacy-policy
