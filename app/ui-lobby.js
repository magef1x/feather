// Fills the draft from champion select. Switched off for everyone until Riot has said whether Feather may do it: the setting
// is hidden, nothing here runs, and releases are built without the part of main.rs that talks to the League client.
const LOBBY_TEST = false;
const TESTER = 'kraugel irl#11111';
const isTester = () => LOBBY_TEST && [S.main, ...S.recent, ...S.favs].some(p => p && ownKey(p) == TESTER);
let lobbyId = null, // the champion select on screen
  lobbySeen = '',
  lobbyOn = false;
function fillDraft(d) {
  const known = id => M.champs[id],
    fresh = lobbyId !== d.id,
    allies = d.allies.filter(p => known(p.id)).slice(0, MAX.allies),
    enemies = d.enemies.filter(known).slice(0, MAX.enemies);
  if (fresh) {
    lobbyId = d.id;
    sel = 0;
    S.locks = {};
  }
  if (d.lane) S.lane = d.lane;
  Object.assign(S, {
    allies: allies.map(p => p.id),
    alocks: Object.fromEntries(allies.filter(p => p.lane).map(p => [p.id, p.lane])),
    enemies,
    // Enemy lanes are a guess, so the ones set by hand stay
    locks: Object.fromEntries(Object.entries(S.locks).filter(([id]) => enemies.includes(+id))),
    bans: d.bans.filter(known).slice(0, MAX.bans),
  });
  if (d.mine && known(d.mine)) sel = d.mine;
  save();
  if (isDraft()) {
    chrome();
    draftView(++seq);
  } else if (fresh) location.hash = '#/' + S.play;
}
async function readLobby() {
  if (!LOBBY_TEST) return;
  let wait = 5000;
  if (S.lobby && M && isTester()) {
    const d = (await ask('lobby').catch(() => null))?.data,
      was = lobbyOn;
    lobbyOn = !!d;
    if (d) {
      wait = 1000;
      const now = JSON.stringify(d);
      if (now != lobbySeen) {
        lobbySeen = now;
        fillDraft(d);
      }
    } else {
      wait = was ? 1000 : 3000;
      lobbySeen = '';
      // The picks stay for the loading screen. The next champion select starts clean
      if (!was) lobbyId = null;
      else if (isDraft()) draftView(++seq);
    }
  } else lobbyOn = false;
  setTimeout(readLobby, wait);
}
