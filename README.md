<img src="icon.svg" width="72" alt="">

# Feather

A lightweight League of Legends draft helper. Type the enemy picks, see who to play, and get the build on the same screen before the timer runs out.

![Solo Q draft with five enemies entered](docs/solo-q.jpg)

## Features

- **Fast entry.** Type `yas lee jinx ` and each space adds a champion. Keys 1–5 choose a card.
- **Lane guessing.** Feather works out who is most likely in which lane. If it is wrong, change the lane under the portrait.
- **Two modes.** Solo Q and Competitive keep separate drafts and filters.
- **Your pool.** Star the champions you play and limit suggestions to them.
- **Builds, matchups and tier lists**, filtered by rank, patch and region.
- **Light.** Two source files, no dependencies, no ads. English and Turkish.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

**Windows:** download the repository and double-click `Feather.bat`.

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
| Lane opponent | Counts double | Counts like any other enemy |
| Team synergy | Not used | Used |
| Bans and used picks | Not used | Excluded from suggestions |
| Team damage split | Not shown | Shown, with a warning if it is one-sided |
| Default data | Emerald+, current patch | Master+, last 30 days |

Matchups with few games are pulled toward zero. The parts are simply added together, so use the number to rank picks and not as a predicted win rate. Competitive mode uses high-rank solo queue data, not pro play.

![Competitive draft with teammates, enemies and bans](docs/competitive.jpg)

## Data and privacy

- Statistics come from [Lolalytics](https://lolalytics.com). Pages are cached for three hours and requests are spaced out. Please keep it that way, and support them by visiting the site.
- Names and images come from Riot's Data Dragon.
- Feather never touches the game or the League client. Your drafts and pool stay in your browser.
- Feather reads Lolalytics pages directly, so a change to their site can break it.

## Legal

The code is under the [MIT License](LICENSE). It does not cover Lolalytics data or Riot Games artwork, including the artwork in the screenshots.

Feather is not affiliated with or endorsed by Lolalytics or Riot Games. League of Legends and Riot Games are trademarks or registered trademarks of Riot Games, Inc.
