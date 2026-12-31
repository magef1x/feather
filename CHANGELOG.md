# Changelog

## 2.23.2

- The rank on a profile now says when it is older than your games. OP.GG often has new games hours before it reads the rank again, so the card shows how many games are missing from it and how they went

## 2.23.1

- New: Feather has an icon next to the clock. Click it to open Feather, right-click to quit, also while the window is hidden with F9

## 2.23.0

- New: Compare, next to Simulator. Type both teams and see who is ahead and by how much, every lane side by side, what each team is missing, who has it hardest, and when to fight. Compare teams in a Solo Q draft brings everything over with your selected pick

## 2.22.3

- Correction to 2.22.0: that test was too kind, because the statistics could already contain the games it was checked on. Tested again with the numbers of the patch before, the better draft won 56%, not 58%
- The same mistake made matchups with few games count too much. They now count much less, and one point is again worth about one percentage point

## 2.22.2

- Every hint that opens under the mouse now has Feather's own look instead of the box Windows draws. In a draft, points against each enemy and with each teammate line up in green and red

## 2.22.1

- Competitive and the simulator no longer add or take up to 3 points for how often pros pick a champion. Over 5,044 professional games it said nothing about who won. Champions pros play in a lane now come first in the lists instead, and the numbers stay honest
- Both pages carry a warning that solo queue numbers say little about games between organized teams

## 2.22.0

- The scores were tested on 1,662 finished ranked games. The better draft won 58% of them, and one point was worth about 1.2 percentage points
- Because of that test: the lane opponent no longer counts double, the simulator no longer gives a bonus for filling a gap, and matchups with few games count a little more. The lane weight can still be changed in Settings
- New notes in a draft: when your team starts behind, which pick does the most on its own, and when a pick lives from its teammates, which ones to play around

## 2.21.3

- Simulator: bans, picks from earlier games and a team's own picks change the scores there as well, the same way as in Solo Q and Competitive

## 2.21.2

- Solo Q has a field for bans again. Banned champions leave the suggestions
- Bans change the numbers. A pick rises when its counter is banned and falls when an easy opponent is, measured from real matchups. Ban Sylas and Malphite moves up

## 2.21.1

- Training, Dodge: every shot can now be dodged. Enemies show up before they cast, shots come from a distance that leaves time to react, and the round starts slower. After a while some come from the dark, without their caster in sight. You can choose your move speed
- Training, Dodge: the champion that hit you is named
- Training, Smite is about skill now, not luck. Both teams stand around the monster, you see who hits it for how much and when a big spell is coming, and the enemy jungler always needs the time shown on screen
- Training rounds fill the window, so champions and ranges are about as big as in the game

## 2.21.0

- New: Training, three short games to warm up with while you wait. Dodge skillshots, kite a chasing enemy, and Smite before the other jungler does. Speeds, ranges, attack times and Smite damage are the ones of the live game, and you can set your ping. It runs inside Feather only and never touches League

## 2.20.0

- Champion pages show items, runes and charts right away, each in a panel of its own, instead of behind More items and charts
- Items show how often they are bought and in how many games
- New: win rate, pick rate and games of every rune
- New charts. Point at one to see the win rate and the games behind it. Game length shows at a glance when a champion is stronger or weaker than usual
- Recent changes is open from the start
- Riot's own lane icons

## 2.19.2

- The line under a champion's name is evenly aligned

## 2.19.1

- Champion pages use the skin chosen in Settings as well

## 2.19.0

- Your champions on the home page appear in their newest skin. Champion skins in Settings can also pick one of the last three at random, or bring back the classic look

## 2.18.0

- Rank and region open as a small grid instead of a long list
- Regions of several countries have a small map instead of a flag
- The region filter also has LAN, LAS, JP, OCE, SG, TW and RU
- New installs start in the smallest size. If you already use Feather, your size stays as it is and can be changed in Settings
- Home: no more empty space under the leaderboard when you have looked up several players

## 2.17.2

- Fixed: with a region chosen in the filter, every matchup said there are no games, and builds against an opponent were missing in the draft. Matchups now always count games from all regions
- The filter button shows the flag of the chosen region, so it is not forgotten
- A matchup that could not be loaded says so and offers to try again, instead of calling it rare

## 2.17.1

- Olymps is removed. Player profiles come from OP.GG again, or from Riot with your own key

## 2.17.0

- Click a champion under Most played on a profile to see only its games, with its win rate, KDA and trends
- Choosing an opponent on a champion page has a search field and offers every champion. Nicknames such as bc and j4 work there too. Before, champions with few games were missing from the list
- Triple, quadra and penta kills are marked in the game list, next to the items
- On EUW, EUNE and NA, games and ranks OP.GG does not have yet are filled in from [Olymps](https://olymps.gg), with permission from their team. These games have no time or items until OP.GG has them. Each player is looked up there at most once every five minutes

## 2.16.0

- Home and your own profile look for new games on their own every five minutes, so there is no need to press Refresh. A new game waits until you are back at the top of the page, so nothing jumps while you read

## 2.15.2

- The leaderboard and the home page show how many days are left in the ranked season
- Ready for the rank reset in January: the LP chart starts anew and the reset is not counted as lost LP

## 2.15.1

- Reading champion select is switched off for everyone, the developer's account included. The code stays in the project for later, but releases are built without it and never contact the League client

## 2.15.0

- Test, work in progress: filling the draft from champion select. It is limited in code to the developer's own account until Riot has answered whether Feather may do this, and does nothing for anyone else
- Fixed: in windows narrower than 1420 pixels the menu could break into two lines or touch the window buttons

## 2.14.2

- Type champions the way players call them: bc, mf, tf, j4, gp, ww, lb and many more. Small typos and left out letters work too

## 2.14.1

- See and edit your pool and your saved players in Settings. A draft has an Edit pool button when it shows only your pool

## 2.14.0

- Riot API key in Settings: with one, every profile shows the newest games, rank and LP straight from Riot, and Refresh really refreshes. Without one, Feather works as before
- Your own page looks for new games every two minutes when there is a key
- Note my games, off by default: your own games show up the moment they end, read from the running game, without a key

## 2.13.0

- A back button next to the logo. The side button of the mouse and Alt with the left arrow work too
- Going back returns to where you were on the page, with the same games open
- Choose the opponent right on a champion page, from a list that shows how each matchup goes
- The star next to a champion now says what it does: Add to my pool
- Uses less memory in long sessions
- Live game finds your region on its own and only asks when it cannot

## 2.12.2

- Streamer mode in a live game is a tag, like the one for professional players

## 2.12.1

- Live game says Streamer mode for players who hide their name

## 2.12.0

- New setting, off by default: mark your pool and show your own win rate among the draft suggestions. It never changes the order
- Practice is now called Simulator, to tell it apart from Competitive

## 2.11.2

- Every champion in the lane is in the draft suggestions: scroll down for more picks, scroll the ban row sideways for more bans, and scroll the list in practice
- Fixed: the update button moved down when the release notes were long

## 2.11.1

- Rarely played champions are suggested again, now with a warning that shows how rare they are in that lane

## 2.11.0

- Champions almost nobody plays in a lane are no longer suggested, unless they are in your pool or pros pick them
- The LP chart shows the rank a player really had at each point, such as Challenger, instead of Master+
- Refresh on a profile says how many new games it found, or that OP.GG has none yet
- Coach notes in the draft: which side the late game favors, who fades, a pick that uses it, one-sided enemy damage and what your team is missing
- Builds for this draft: runes and first items follow your lane opponent, boots and later items weigh all five enemies. A green dot marks what differs from the general build, and General switches it off

## 2.10.0

- Fixed: after scrolling a little, the top menu slid under an invisible window bar and stopped taking clicks
- Fixed: the window buttons sat on top of the menu in smaller windows
- Fixed: the draft could show the runes of a different champion than the selected card
- The top menu stays in view while you scroll
- Solo Q has a field for your team, and counts how each pick fits it
- Background effects and the winter look are off by default. Both are in Settings
- The rank and patch filter only shows on pages that use it

## 2.9.0

- Fearless series in Competitive: Next game closes everything both teams picked and clears the draft, New series starts over
- The Fearless field is now called Played earlier and says when to use it

## 2.8.1

- Competitive draft: separate fields for bans and for Fearless champions from earlier games
- Competitive draft suggests bans as well as picks, for the lanes the enemy still has open
- The lane list under a champion no longer shows the guessed lane twice

## 2.8.0

- Calmer draft screen: small cards, no large pictures, no changing colors and no snow
- Competitive and practice drafts count what professional teams really pick in each lane, so solo queue favorites no longer lead

## 2.7.0

- Professional players show their name and team on the leaderboard, on profiles and in live games

## 2.6.0

- Drafts show whether short or long games favor you, for your pick against the enemy team
- Each draft mode says what it is for
- Click a lane on a profile to see only its games and how you do there
- Find duos: who you keep playing with, and your win rate together

## 2.5.0

- Smaller boxes, rows and pictures everywhere, so more fits on one screen
- Size setting: make everything smaller or larger

## 2.4.0

- Every past season with its rank and LP, and your highest rank
- A proper page when a champion is rarely played in a lane, with the lanes that do have a build
- One look for every error message
- Data credits moved to Settings

## 2.3.0

- The LP chart has many more points from the start, and shows your gain over the last 7 and 30 days
- Your rank updates sooner after a game
- Games show spells, runes and your place among the ten players, and each day shows its total LP

## 2.2.0

- New home page for your account: trends for KDA, kill participation, CS, damage, gold and deaths, your rank, latest games with a score, champions and lanes
- Leaderboard for every server, with the LP needed for Challenger and Grandmaster
- LP won or lost next to each ranked game, once OP.GG has counted it
- ARAM: Mayhem has its own tier list, builds and all augments, separate from normal ARAM
- ARAM and Arena champion pages show spells, starting items, boots, every item slot and Arena augments
- Hover an item, rune, spell or augment to see its price, stats, effect and parts
- Fixed: LP is only kept for your own account

## 2.1.0

- LP chart on your profile and home page. Hover it to see each point
- ARAM, Arena and TFT pages, next to the tier list: tier lists, builds, ARAM: Mayhem augments and TFT comps
- Region lists now show flags and full names, and rank lists show rank emblems
- League logos on the Esports page
- New scrollbar and loading animation
- Live game opens at once instead of leaving the previous page on screen
- Fixed: champion art was cut off at the top of the window

## 2.0.0

- Feather is now a real Windows app with its own window and installer. Node.js is no longer needed
- My account: today's wins, LP, KDA and champions on the home page
- Practice draft: run both teams in tournament order, see what each side is missing, and get pick and ban ideas. Supports fearless series
- Esports: recent professional drafts, which open in practice with one click
- Patch notes, and the recent changes of every champion on its page
- Winter look with snow from December to February. It can be turned off in Settings
- Press F9 to show or hide Feather, even while League is open. The key can be changed in Settings
- Keep on top setting for champion select
- Updates are signed, and only versions signed by the developer install
- Coming from 1.x: install 2.0.0 once by hand, then delete the old folder. Your pool and settings start fresh

## 1.2.1

- Reduce effects setting, for slower graphics cards
- Stricter browser security rules, and updates are checked more carefully before installing
- Lower memory use, and old saved data is cleaned up
- Code split into smaller files, with automatic tests

## 1.2.0

- New look, with a home page built around search (Ctrl K)
- Player profiles: rank, champion pool, recent games and full scoreboards
- Live game page: ranks and champion win rates for everyone in your match
- Fill your champion pool from your profile with one click

## 1.1.0

- Settings page: language, opening mode, lane opponent weight and data refresh
- Update check, with one-click install and restart

## 1.0.0

- First version: Solo Q and Competitive drafts, lane guessing, builds, matchups and tier lists
