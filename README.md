<img src="icon.svg" width="72" alt="">

# Feather

A lightweight League of Legends draft helper. Type the enemy picks, see who to play, and get the build on the same screen before the timer runs out.

![Solo Q draft with five enemies entered](docs/solo-q.jpg)

![Home page with search and the best picks for every lane](docs/home.jpg)

## Features

- **Fast entry.** Type `yas lee jinx ` and each space adds a champion. Keys 1–5 choose a card.
- **Lane guessing.** Feather works out who is most likely in which lane. If it is wrong, change the lane under the portrait.
- **Two modes.** Solo Q and Competitive keep separate drafts and filters.
- **Player profiles.** Search any `name#tag` for rank, champion pool and recent games, and open a game to see all ten players.
- **Live game.** Once a match starts, see everyone's rank and how they do on their champion.
- **Your pool.** Star the champions you play and limit suggestions to them.
- **Builds, matchups and tier lists**, filtered by rank, patch and region.
- **Updates itself.** Open Settings, press one button, and Feather installs the new version and restarts.
- **Light.** No dependencies, no ads, and a Reduce effects setting for slower graphics cards. English and Turkish.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

**Windows:** download `Feather.zip` from the [latest release](https://github.com/magef1x/feather/releases/latest), extract it and double-click `Feather.bat`.

**Any system:**

```
git clone https://github.com/magef1x/feather
cd feather
node server.mjs
```

Feather opens at `http://localhost:5123`. Set the `PORT` environment variable to use another port.

## How picks are scored

The big number is an estimated edge over an average pick, in percentage points:

- the champion's win rate in that lane, compared with the average
- plus how much better or worse than expected it does against each enemy
- plus, in Competitive, how well it does with each teammate

| | Solo Q | Competitive |
|---|---|---|
| Lane opponent | Counts double (change it in Settings) | Counts like any other enemy |
| Team synergy | Not used | Used |
| Bans and used picks | Not used | Excluded from suggestions |
| Team damage split | Not shown | Shown, with a warning if it is one-sided |
| Default data | Emerald+, current patch | Master+, last 30 days |

Matchups with few games are pulled toward zero. The parts are simply added together, so use the number to rank picks and not as a predicted win rate. Competitive mode uses high-rank solo queue data, not pro play.

![Competitive draft with teammates, enemies and bans](docs/competitive.jpg)

## Data and privacy

- Statistics come from [Lolalytics](https://lolalytics.com). Pages are cached for three hours and requests are spaced out. Please keep it that way, and support them by visiting the site.
- Names and images come from Riot's Data Dragon.
- Player profiles come from [OP.GG](https://op.gg) through its public MCP endpoint. They are kept in memory only and never saved to disk.
- The Live game page reads Riot's [Live Client Data API](https://developer.riotgames.com/docs/lol), which the running game serves on your own computer. Feather only asks while that page is open, never reads game memory, and keeps hidden players hidden. It does not connect to the League client.
- Your drafts, pool and recent searches stay in your browser.
- Feather asks GitHub for the latest version when it opens. You can turn this off in Settings.
- Feather reads Lolalytics pages directly, so a change to their site can break it.

## Code

There is no build step. Edit a file and reload.

| File | What it does |
|---|---|
| `server.mjs` | Local server, cache and routes |
| `sources.mjs` | Reads Lolalytics, OP.GG, the running game and Data Dragon |
| `update.mjs` | Checks for and installs new versions |
| `ui-*.js` | One file per page. Plain scripts loaded in order by `index.html` |
| `test/` | `npm test` runs offline. `npm run check-sources` asks the real services |

GitHub runs the tests on every push, and once a day checks that the outside services still answer in the expected format.

## Releasing

1. Change `version` in `package.json` and add a section for it to `CHANGELOG.md`.
2. On GitHub open **Actions → Release → Run workflow**, or push a matching tag such as `v1.2.0`.

GitHub Actions then builds `Feather.zip` and `update.json`, the file that installed copies use to update.

## Legal

The code is under the [MIT License](LICENSE). It does not cover Lolalytics or OP.GG data or Riot Games artwork, including the artwork in the screenshots.

Feather is not affiliated with or endorsed by Lolalytics, OP.GG or Riot Games. League of Legends and Riot Games are trademarks or registered trademarks of Riot Games, Inc.
