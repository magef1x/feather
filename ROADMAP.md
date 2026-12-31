# Roadmap

What is next for Feather. Dates follow Riot's announcements and can move.

## January 2027: Season 1 and Ranked Rush

- [x] Days left in the season on the leaderboard and the home page
- [x] The rank reset starts a new LP chart and is not counted as lost LP
- [ ] Check the new keystones and items once patch 27.1 is live
- [ ] Set the end date of the new season when Riot announces it (`SEASON_END` in `app/ui-dash.js`)

## Waiting for Riot

- [ ] Whether Feather may read champion select, and whether its data sources are acceptable
- [ ] With a production API key: a small server, so everyone gets the newest games without a key of their own

## League of Legends: New Dawn, later in 2027

Riot plans a new client, a new look for the map and simpler runes. Feather keeps working on the current game until then, and nothing is rewritten on guesses.

**After the full reveal in January**

- [ ] List what really changes: runes, champion select, lanes, items
- [ ] Check whether the Live Client Data API stays. The Live game page and Note my games depend on it

**When the playtest or developer documentation is out**

- [ ] Runes: the rune page and the runes under a draft (`app/ui-champion.js`, `app/ui-draft.js`)
- [ ] Champion select: how a draft works in the new client, and whether Keep on top and the F9 key still suit it
- [ ] Remove the unused code for the old League client (`app/ui-lobby.js`, `lobby` in `src-tauri/src/main.rs`)

**In the first weeks after launch**

- [ ] Show only games from after the update, and say when there are still too few of them
- [ ] New screenshots
