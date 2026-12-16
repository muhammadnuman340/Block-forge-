# Google Play Data safety answers

Answers for the Play Console "Data safety" form for builds **without ads** (`bfAds=false`),
matching `public/privacy.html`. For the release that turns ads on, use
`data-safety-with-ads.md` and `docs/privacy-with-ads.html` instead.

| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | Not applicable (nothing is sent) |
| Do you provide a way for users to request that their data is deleted? | Yes: Settings → Progress and privacy → Reset progress erases everything on the device |
| Privacy policy URL | Host `public/privacy.html` at a public address (for example your website) and paste that URL |

Why "No": all progress (scores, coins, settings, missions, achievements, recent games, player
name) stays in the app's own storage on the device. The game makes no network requests, has no
accounts, ads, analytics or crash reporting. Sharing a score or a backup opens the system share
sheet; the user picks where it goes, and Google treats that as user-initiated, not collection.

Battery level is read on the device only to suggest battery saver; it is not stored or sent,
so it is not "collected" under Google's definition.

Content rating questionnaire: no violence, no user-generated content, no chat, no gambling with
real money (coins and gems are earned in play and cannot be bought while
`REAL_MONEY_STORE_ENABLED` is `false`).

Android backup: the manifest keeps `allowBackup="true"`, so Android's own backup can copy the
game's storage to the player's Google account. The app never sends or reads that copy; Google
runs it. Play's Data safety help does not mention Android backup, so this is treated as not
"collected" by the app (an inference, not a Google statement). The privacy policy says so plainly.

Other App content answers for 1.7.0: Ads: **No**. Advertising ID: **No** (no ad SDK in this
build). App access: **All functionality is available without special access**. Government apps,
financial features, health, news: **No**. Target audience: **13 and over** is the safer pick
while ads are planned (an under-13 audience brings Play's Families policy, which limits ad SDKs).
