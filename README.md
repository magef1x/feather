# <img src="app/icon.svg" width="36" align="top" alt=""> Feather

A lightweight League of Legends draft helper. Type the enemy picks, see who to play, and get the build on the same screen before the timer runs out.

![Solo Q draft with five enemies entered](docs/solo-q.jpg)

![Home page with your trends, rank and latest games](docs/home.jpg)

## Features

- **Fast entry.** Type `yas lee jinx ` and each space adds a champion. Nicknames like `bc`, `mf` or `j4` and small typos work too. Keys 1–5 choose a card.
- **Game length.** See whether a short or a long game favors your pick against the enemy team.
- **Coach notes.** Once both teams take shape, short notes say who the late game favors, who fades, and what your team is missing.
- **Builds for the matchup.** Runes and first items follow your lane opponent, boots and later items weigh every enemy. Switch to General to see the build against everyone.
- **Lane guessing.** Feather works out who is most likely in which lane. If it is wrong, change the lane under the portrait.
- **Two modes.** Solo Q is for your own ranked game. Competitive is for five-stacks: it adds ban suggestions, Fearless series and what pros really pick.
- **Pros by name.** Professional players show their name and team on the leaderboard, on profiles and in live games.
- **Lanes and duos.** On a profile, see one lane at a time and who you keep winning with.
- **Player profiles.** Search any `name#tag` for rank, champion pool and recent games, and open a game to see all ten players.
- **Live game.** Once a match starts, see everyone's rank and how they do on their champion.
- **Your home page.** Mark your account to see trends, your rank and LP, LP per game, latest games, champions and lanes.
- **Leaderboard.** The top 1,000 players of every server, and the LP needed for Challenger and Grandmaster.
- **Your champions, if you want them.** Suggestions judge the draft, not you. A setting can mark your pool and show your own win rate next to them.
- **Draft simulator.** Run both teams in tournament order, with what each side is missing and what to pick or ban next. Works for fearless series.
- **Esports drafts.** Recent professional games with picks and bans. Open any of them in the simulator.
- **Patch notes** with buffs and nerfs marked, and a change history on every champion page.
- **ARAM, ARAM: Mayhem, Arena and TFT.** Separate tier lists and builds, every augment, and the best TFT comps.
- **Item details.** Hover any item, rune, spell or augment for its price, stats and effect.
- **Compare.** Type both teams, or bring them over from your draft, and see who is ahead, lane by lane, what each side is missing and when to fight.
- **Training.** Three short games for the time between matches: dodge skillshots, kite, and Smite on time, with the speeds and ranges of the live game.
- **Your pool.** Star the champions you play and limit suggestions to them.
- **Builds, matchups and tier lists**, filtered by rank, patch and region.
- **One key away.** Press F9 to show or hide Feather, even while League is open. While it is hidden, its icon next to the clock opens it or quits it.
- **Updates itself.** Press one button in Settings. Only versions signed by the developer install.
- **Light.** A small app with no ads, built with [Tauri](https://tauri.app). English and Turkish.

## Install

Download `Feather-setup.exe` from the [latest release](https://github.com/magef1x/feather/releases/latest) and run it. Windows 10 or 11.

The installer is not signed with a paid Windows certificate, so Windows may show a SmartScreen warning the first time. Choose **More info**, then **Run anyway**.

## How picks are scored

The big number is an estimated edge over an average pick, in percentage points:

- the champion's win rate in that lane, compared with the average
- plus how much better or worse than expected it does against each enemy
- plus how well it does with each teammate

|                                     | Solo Q                                   | Competitive                                     |
| ----------------------------------- | ---------------------------------------- | ----------------------------------------------- |
| Lane opponent                       | Like the others (change it in Settings)  | Counts like any other enemy                     |
| Team synergy                        | Used                                     | Used                                            |
| Bans                                | Excluded, and they move the numbers      | The same, and bans are suggested too            |
| Played earlier, for Fearless series | Not used                                 | Own field, excluded. Next game fills it for you |
| Team damage split                   | Shown, with a warning if it is one-sided | Shown, with a warning if it is one-sided        |
| Default data                        | Emerald+, current patch                  | Master+, last 30 days                           |

Matchups with few games are pulled toward zero. The parts are simply added together.

**Does it work?** A little, as a draft can. Tested in December 2026 on 1,662 finished ranked games from Emerald to Master, using only the numbers of the patch before, so no game was part of its own prediction. The team with the better score won 56% of them, and one point was worth about one percentage point of win rate. Champion strength is the most reliable part, single matchups the least. Counting the lane opponent double, or a bonus for filling a gap such as a frontline, did not make it better. Most games are decided by playing.

The number is about the average player. In Competitive, champions that professional teams picked in that lane recently are listed first. That only changes the order: over 5,044 professional games, how often a champion had been picked said nothing about who won. The numbers come from high-rank solo queue and mean much less between professional teams, where one point was worth about 0.3 percentage points. Use them there to compare matchups, not to predict a result.

Champions in fewer than one game in 200 carry a warning, because a handful of dedicated players lift their win rate. Professional picks do not get one.

### How the build is mixed

- Runes, skills and the first items come from games against your lane opponent, when there are at least 1,000 of them.
- Boots and later items use games against each enemy in their own lane. Popular multiplies how much more or less often an item is bought against each of them. Best win rate adds up how much better or worse it does.
- Enemies with fewer than 300 games are left out, and small samples count less.
- Your own team only changes the damage split shown under the build, because there is no build data by teammate.

![Draft simulator with both teams](docs/practice.jpg)

![Professional drafts](docs/esports.jpg)

![ARAM: Mayhem augments and items for a champion](docs/mayhem.jpg)

## Roadmap

What is planned, including League of Legends: New Dawn, is in [ROADMAP.md](ROADMAP.md).

## Data and privacy

- Statistics come from [Lolalytics](https://lolalytics.com). Data is cached for three hours and requests are spaced out. Please keep it that way, and support them by visiting the site.
- Professional drafts come from [Leaguepedia](https://lol.fandom.com) (CC BY-SA 3.0). Patch notes come from the [League of Legends Wiki](https://wiki.leagueoflegends.com) (CC BY-SA 4.0).
- Names and images come from Riot's Data Dragon. ARAM: Mayhem, Arena augments, the leaderboard and TFT comps come from OP.GG.
- The LP chart joins the few points OP.GG keeps with the ones Feather notes on your computer, so it gets more detailed as you use it.
- Player profiles come from [OP.GG](https://op.gg) through its public MCP endpoint. They are kept in memory only and never saved to disk, apart from your own LP.
- The Live game page reads Riot's [Live Client Data API](https://developer.riotgames.com/docs/lol), which the running game serves on your own computer. Feather asks while that page is open, and, if you turn on Note my games in Settings, every few seconds in the background to note how your own games end. It never reads game memory, saves only your own numbers on your computer, and keeps hidden players hidden. It never clicks, picks, bans or accepts for you.
- Feather does not contact the League client. Code for reading champion select is in the project but switched off for everyone, and releases are built without it, until Riot has answered whether Feather may do it.
- With your own [Riot API](https://developer.riotgames.com) key in Settings, profiles get the newest games and rank from Riot. The key is stored unencrypted on your computer and is only ever sent to Riot.
- Your drafts, pool and recent searches stay on your computer.
- Feather asks GitHub for the latest version when it opens. You can turn this off in Settings.
- Feather reads Lolalytics pages directly, so a change to their site can break it.

## Development

You need [Node.js](https://nodejs.org) 22 or newer. For the app itself you also need the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```
npm run dev     # the interface in your browser at http://localhost:5123
npm install
npm run app     # the real app
npm test
```

| Path                    | What it does                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `app/sources.js`        | Reads every outside service Feather uses                                                   |
| `app/backend.js`        | Checks requests and caches answers                                                         |
| `app/ui-*.js`           | One file per page. Plain scripts loaded in order by `index.html`                           |
| `src-tauri/src/main.rs` | The window, the hotkey, the tray icon, updates, and the only code that can use the network |
| `scripts/dev.mjs`       | Stands in for the native side in a browser                                                 |

The page cannot reach the internet by itself. It asks the native side, which only connects to the services listed above. GitHub runs the tests on every push, and once a day checks that those services still answer in the expected format.

### Releasing

Change `version` in `package.json` and `src-tauri/Cargo.toml`, add a section to `CHANGELOG.md`, and push to `main`. GitHub then builds, signs and publishes the release. Pushes that keep the same version publish nothing.

Updates are signed with the `TAURI_SIGNING_PRIVATE_KEY` repository secret.

## Legal

The code is under the [MIT License](LICENSE). It does not cover data from Lolalytics, OP.GG, Leaguepedia or the wiki, or Riot Games artwork, including the artwork in the screenshots, the rank emblems in `app/ranks`, the lane icons and the league logos in `app/leagues`. The flags in `app/flags` come from [flag-icons](https://github.com/lipis/flag-icons) (MIT), and the region maps next to them are drawn from [Natural Earth](https://www.naturalearthdata.com) (public domain).

Feather is not affiliated with or endorsed by Lolalytics, OP.GG, Leaguepedia or Riot Games. League of Legends and Riot Games are trademarks or registered trademarks of Riot Games, Inc.
