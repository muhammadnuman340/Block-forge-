# Block Forge: what successful block puzzle games do (research, 3 Dec 2026)

How the leading block puzzle games keep players and earn money, what players complain about,
and what that means for Block Forge. Figures from analytics vendors and agency blogs are
estimates; treat them as directions, not facts. Sources are at the end.

## 1. What the genre looks like

- **Block Blast is the genre leader.** It earned an estimated $127 million from ads in
  January–May 2026, the most of any mobile game in that period, while running one of the
  lighter ad loads in its category. It reportedly ran around 25,000 A/B tests in 2025, mostly
  aimed at keeping players, not at squeezing more ads in. [Applixir], [TechRadar]
- **Standard money model: ads, not purchases.** Block puzzles usually show an interstitial now
  and then between games plus one rewarded ad, because endless play needs no hand-made
  levels and little live content. [Udonis], [Raijinn]
- **Where the leader shows ads:** banners and interstitials from the first session, banners during
  play, interstitials between games, and rewarded ads. [MAF], [Playgama]
- **Retention:** one vendor estimate for Block Blast is 26% of players back on day 1, 4% on
  day 7, 1% on day 30. General puzzle benchmarks are higher: about 30–40% day 1, 10–20%
  day 7, and puzzles keep players better than most genres at day 28. [Udonis], [GameAnalytics],
  [GameWorldObserver]. Day-7 retention mostly follows the progression system. [Roblox docs]
- **Modes the leader added on top of the endless board:** an Adventure mode (stages with
  obstacles and a score goal or a pattern to clear in a set number of moves), a short timed
  mode, and seasonal events where clearing adventure stages collects picture pieces that build
  a celebration image. [Google Play], [blockblast.com]
- **Small touches that matter:** short praise messages after good moves reinforce the
  player's choices. [MAF]

## 2. What players complain about (reviews of the top games)

1. **Too many ads**, ads after every game, and no way to pay to remove them.
2. **Unfair pieces**: players feel the game deals sets that cannot fit on purpose.
3. **Crashes during ads** that lose progress.
4. **Missing controls**: players ask for rotate and undo.

What they praise: stress relief and **playing offline**. [JustUseApp], [ComplaintsBoard], [Gamebrain]

## 3. How Block Forge compares

| Topic | The genre | Block Forge today |
| --- | --- | --- |
| Endless board | Yes | Classic, Endless, Zen and more |
| Adventure / levels | Adventure mode with obstacles | Campaign (200 stages in 20 worlds, with ice and stone) and Puzzle lab (30 puzzles in 3 tiers) |
| Timed mode | Short timed mode | Blitz (3 minutes) |
| Seasonal events | Collect picture pieces through stages | Not yet: Daily, Weekly and Token hunt only |
| Fair pieces | Common complaint | Every random tray has a piece that fits while the board has room (tested) |
| Undo / rotate | Asked for | Undo and Hold exist; no rotate |
| Offline | Praised | Fully offline |
| Ads | Banner, interstitial, rewarded | Prepared, switched off |
| Remove ads | Missing in many games, players ask | Planned (Play billing) |
| Colour-blind help | Rarely mentioned | Patterns on look-alike colours, Block patterns setting |

## 4. What to do, in order

### Before ads (version 1.0)

1. **Say what makes Block Forge different in the store listing.** Google Play has no keyword
   field: words must be in the title, short description and full description. Short words like
   "puzzle" are too crowded; use player phrases such as "offline block puzzle", "no wifi",
   "fair pieces", "colour-blind friendly". Mine your own reviews for words later. [AppTweak],
   [AppFollow], [Game Developer]
2. **Screenshots:** real gameplay with one short caption each. Do not write "Best", "#1",
   "New" or "Play now" on them (Google policy guidance). Test one set against another later.
   [AppTweak], [Appfigures]
3. **Keep the fair-deal promise visible**: unfair pieces are the second biggest complaint in the
   genre and Block Forge already solves it.

### When ads go in

4. **Start light, like the leader:** interstitial between games (the code shows one every 3
   finished games), never mid-game. Rewarded ads only where the player chooses them.
5. **One rewarded placement first: Continue at game over.** Running out of moves is the natural
   pause point Unity recommends. Watching a rewarded ad should reset the interstitial timer.
   Base reward sizes on the game economy, not on ad income. [Unity rewarded fundamentals],
   [Azurgames]
6. **Banner during play: decide with data.** The leader shows banners during play, but the
   biggest complaint is ad load. Start with menu and game-over only, or a short test.
7. **Offer "Remove ads"** (Play billing): players ask for it in reviews of the top games.
8. **Never let an ad crash or lose a game**: the game already saves after every move; keep it.
9. **Use LevelPlay, not the direct Unity Ads SDK** (done; see section 5).

### More content (keeps day-7 players)

10. **Seasonal event built from real stages**, for example a winter set of campaign-style stages
    where each cleared stage reveals part of a picture. Only if the stages are real and tested.
11. **More Puzzle lab puzzles**: each new one is cheap to make and the solver test proves it.
    Done 10 Dec 2026: 10 → 30 puzzles in three tiers.
12. **Optional rotate power-up**: players ask for rotation; as a power-up it does not change the
    base game.

### Web version later

13. **CrazyGames:** ads only through their SDK; games earn nothing until "Full Launch";
    payouts from €100 a month. **Poki:** 50/50 on players Poki brings, 100% on players you bring,
    usually a web-exclusive deal. Check both sites' current terms before signing. [CrazyGames docs],
    [Poki SDK], [Playgama]

## 5. Important for the ad code

Unity says direct Unity Ads integrations **may earn less from 1 April 2026**, and that the Unity
Ads network now works through **bidding** (LevelPlay mediation). Fill continues for direct
integrations, so ads still show, but earnings may be lower. [Unity LevelPlay migration],
[Unity monetization strategy]

**Done (3 Dec 2026):** the ad plugin now uses the **LevelPlay** Android SDK 9.8.0 with the Unity Ads
adapter (Unity Ads as a bidder). Do not add AdMob as a LevelPlay network: the AdMob account is not
available (see GAME-PLAN "Earning money"). Steps to switch ads on: `docs/RELEASE.md` section 4.

## Sources

- [Applixir]: https://www.applixir.com/blog/the-block-blast-playbook-what-127m-in-ad-revenue-actually-bought/
- [TechRadar]: https://www.techradar.com/pro/the-dark-side-of-free-mobile-games-how-developers-reverse-engineer-your-patience-to-milk-ad-revenue
- [Udonis]: https://www.blog.udonis.co/statistics/block-blast
- [Raijinn]: https://raijinnstudio.com/blog/how-to-develop-game-like-block-blast
- [MAF]: https://maf.ad/en/blog/block-blast/
- [Playgama]: https://playgama.com/blog/?p=11153
- [GameAnalytics]: https://www.gameanalytics.com/blog/key-lessons-boost-game-retention
- [GameWorldObserver]: https://gameworldobserver.com/2019/07/01/gameanalytics-benchmark-stats
- [Roblox docs]: https://create.roblox.com/docs/production/analytics/retention
- [Google Play]: https://play.google.com/store/games/?hl=id
- [blockblast.com]: https://www.blockblast.com/news/10
- [JustUseApp]: https://justuseapp.com/en/app/1617391485/block-blast/reviews
- [ComplaintsBoard]: https://www.complaintsboard.com/woodoku-wood-block-puzzles-b149599
- [Gamebrain]: https://gamebrain.co/game/woodoku-wood-block-puzzle
- [AppTweak]: https://www.apptweak.com/en/aso-blog/play-store-keyword-research
- [AppFollow]: https://appfollow.io/blog/app-store-optimization-for-games
- [Game Developer]: https://www.gamedeveloper.com/business/app-store-optimization-for-game-developers
- [Appfigures]: https://appfigures.com/resources/teardowns/jigsaw-puzzle
- [Unity rewarded fundamentals]: https://unity.com/blog/the-fundamentals-of-rewarded-video-ad-placements
- [Azurgames]: https://azurgames.com/blog/the-nuances-of-our-ad-monetization-setup-when-to-replace-rewarded-ads-with-interstitials-and-when-its-better-not-to-show-ads-at-all/
- [Unity LevelPlay migration]: https://docs.unity.com/grow/levelplay/sdk/unity/migrate-from-unity-ads-to-levelplay
- [Unity monetization strategy]: https://docs.unity.com/grow/ads/monetization-strategy
- [CrazyGames docs]: https://docs.crazygames.com/requirements/intro/
- [Poki SDK]: https://sdk.poki.com/
