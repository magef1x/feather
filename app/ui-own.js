// Your own games, noted from the running game the moment they end. OP.GG adds the same games later, with more detail,
// and takes over from then on.
const ownKey = p => (p.name + '#' + p.tag).toLowerCase();
function keepGame(g) {
  const champ = Object.entries(M.champs).find(([, v]) => v.i.toLowerCase() == g.champ.toLowerCase())?.[0];
  if (!champ) return false;
  const spells = g.spells.map(i => +(Object.entries(M.spells).find(([, v]) => v.i == i)?.[0] || 0)).filter(Boolean),
    x = { ...g, champ: +champ, spells, who: ownKey(g) },
    // Leaving and coming back ends a game twice. The later note knows more
    old = S.log.findIndex(o => o.who == x.who && o.champ == x.champ && Math.abs(o.start - x.start) < 12e4);
  if (old >= 0) S.log.splice(old, 1);
  S.log = [x, ...S.log].slice(0, 20);
  save();
  return true;
}
const sameGame = (g, o) => g.p.champion_id == o.champ && Math.abs(new Date(g.created_at) - o.end) < 9e5;
/** Noted games OP.GG does not have yet, in the shape of its own games */
function justPlayed(who, G) {
  const mine = S.log.filter(o => o.who == ownKey(who));
  if (!mine.length) return [];
  const known = o => G.some(g => sameGame(g, o)),
    old = o => Date.now() - o.end > 3 * 864e5,
    left = mine.filter(o => !known(o) && !old(o));
  if (left.length < mine.length) {
    S.log = S.log.filter(o => o.who != ownKey(who) || left.includes(o));
    save();
  }
  return left.map(o => ({
    noted: true,
    id: 'noted' + o.start,
    created_at: new Date(o.end).toISOString(),
    game_length_second: o.time,
    game_type: { CLASSIC: X('Rift', 'Vadi'), ARAM: 'ARAM', CHERRY: 'Arena', KIWI: 'ARAM: Mayhem' }[o.mode] || o.mode,
    teams: [{ key: 'us', game_stat: { champion_kill: o.team } }],
    p: {
      team_key: 'us',
      champion_id: o.champ,
      items: o.items,
      spells: o.spells,
      rune: { primary_rune_id: o.runes[0], secondary_page_id: o.runes[1] },
      stats: { kill: o.k, death: o.d, assist: o.a, minion_kill: o.cs, result: o.result },
    },
  }));
}
const newTag = () =>
  `<em class="new" title="${X('Noted from the game itself. Score, damage and LP follow once OP.GG has it', 'Oyunun kendisinden not edildi. Puan, hasar ve LP, OP.GG maçı alınca gelir')}">${X('New', 'Yeni')}</em>`;

// ---------- keeping up ----------
/** The account on screen when it is yours: home, or a profile you marked or played on */
const ownOnPage = () => {
  const { a } = route();
  if (!a[0]) return S.main;
  const x = a[0] == 'p' && S.last;
  return x && ((S.main && pk(x) == pk(S.main)) || S.log.some(o => o.who == ownKey(x))) ? x : null;
};
const undisturbed = () => scrollY < 80 && !$('.det') && !/INPUT|SELECT/.test(document.activeElement.tagName);
let askedAt = 0,
  newFor = ''; // the account a new game has arrived for, until it is on screen
async function keepUp() {
  const list = (await ask('played').catch(() => null))?.data || [],
    added = list.filter(keepGame).length,
    who = ownOnPage();
  if (!who) return;
  if (added) newFor = pk(who);
  // Every five minutes, more often when a noted game waits or a Riot key makes games arrive sooner
  const waits = S.log.filter(o => o.who == ownKey(who)),
    every = backend.hasRiotKey() ? 12e4 : waits.length ? 18e4 : 3e5;
  if (!document.hidden && Date.now() - askedAt >= every) {
    askedAt = Date.now();
    const { region, name, tag } = who,
      seen = newest.get(pk(who)) || 0,
      r = await ask('player', { region, name, tag, fresh: 1 }).catch(() => null),
      G = r ? playable(r.data) : [];
    if (waits.some(o => G.some(g => sameGame(g, o))) || (seen && G.some(g => +new Date(g.created_at) > seen))) newFor = pk(who);
  }
  // Nothing moves while you scroll, read a game or type. It shows as soon as you are back at the top
  if (newFor && ownOnPage() == who && newFor == pk(who) && undisturbed()) {
    newFor = '';
    render();
  }
}
// ---------- Riot API key ----------
// Stored on its own, so it never travels with the other settings
const riotKey = {
  read() {
    try {
      return localStorage.featherRiotKey || '';
    } catch {
      return '';
    }
  },
  write(k) {
    try {
      k ? (localStorage.featherRiotKey = k) : delete localStorage.featherRiotKey;
    } catch {}
    backend.riotKey(k);
  },
};
let riotSays = '';
const RIOT_SAYS = () => ({
  ok: X('Working. Profiles now show the newest games and LP', 'Çalışıyor. Profillerde en yeni maçlar ve LP görünür'),
  'riot key': X('Riot did not accept this key. It may have expired', 'Riot bu anahtarı kabul etmedi. Süresi dolmuş olabilir'),
  'riot busy': X('The key is fine, but over its limit. Wait two minutes', 'Anahtar doğru ama sınırı doldu. İki dakika bekle'),
});
const riotRow = () =>
  `<div class="opt-row"><div><label for="s-riot">${X('Riot API key', 'Riot API anahtarı')}</label><span class="m">${esc(riotSays) || X('Optional. Shows the newest games and LP of every player right away, without waiting for OP.GG. Stays on this computer', 'İsteğe bağlı. Herkesin en yeni maçını ve LP’sini OP.GG’yi beklemeden gösterir. Bu bilgisayarda kalır')}</span></div>${
    riotKey.read()
      ? `<button class="btn" data-riotoff>${X('Remove key', 'Anahtarı sil')}</button>`
      : `<form class="rk" id="rk"><input id="s-riot" type="password" autocomplete="off" spellcheck="false" placeholder="RGAPI-…"><button class="btn">${X('Save', 'Kaydet')}</button></form>`
  }</div>`;
async function checkRiot() {
  riotSays = X('Checking…', 'Kontrol ediliyor…');
  settingsView();
  riotSays = await ask('riottest').then(
    () => RIOT_SAYS().ok,
    e => RIOT_SAYS()[e.raw] || X('Riot could not be reached. Try again later', 'Riot’a ulaşılamadı. Sonra tekrar dene'),
  );
  if (route().a[0] == 'settings') settingsView();
}
app.addEventListener('submit', e => {
  if (e.target.id != 'rk') return;
  e.preventDefault();
  const k = $('#s-riot').value.trim();
  if (!k) return;
  riotKey.write(k);
  checkRiot();
});
app.addEventListener('click', e => {
  if (!e.target.closest('[data-riotoff]')) return;
  riotKey.write('');
  riotSays = '';
  settingsView();
});
function startNotes() {
  backend.watch(S.rec);
  setInterval(keepUp, 1e4);
  document.addEventListener('visibilitychange', () => document.hidden || keepUp());
}
