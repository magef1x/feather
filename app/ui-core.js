// Shared helpers: settings, language, data loading and small HTML pieces
const $ = s => document.querySelector(s),
  app = $('#app'),
  esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const LS = ['top', 'jungle', 'middle', 'bottom', 'support'];
const TN = ['?', 'S+', 'S', 'S-', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-'];
// UI text: X(english, turkish). setLang() rebuilds the label tables when the language changes.
let LN,
  TIER,
  REG,
  MODE,
  MOD,
  PH,
  TR = false;
const X = (en, tr) => (TR ? tr : en);
function setLang() {
  document.body.classList.toggle('lite', !S.fx);
  TR = S.lang == 'tr_TR';
  document.documentElement.lang = TR ? 'tr' : 'en';
  LN = TR
    ? { top: 'Üst', jungle: 'Orman', middle: 'Orta', bottom: 'Alt', support: 'Destek' }
    : { top: 'Top', jungle: 'Jungle', middle: 'Mid', bottom: 'Bot', support: 'Support' };
  // From the top down, a rank and everything above it side by side
  TIER = {
    all: X('All ranks', 'Tüm ligler'),
    challenger: 'Challenger',
    grandmaster_plus: 'Grandmaster+',
    master_plus: 'Master+',
    diamond: 'Diamond',
    diamond_plus: 'Diamond+',
    emerald: 'Emerald',
    emerald_plus: 'Emerald+',
    platinum: 'Platinum',
    platinum_plus: 'Platinum+',
    gold: 'Gold',
    gold_plus: 'Gold+',
    silver: 'Silver',
    bronze: 'Bronze',
    iron: 'Iron',
  };
  REG = { all: X('All regions', 'Tüm bölgeler') };
  for (const r of 'euw eune tr na br lan las kr jp oce sg tw vn ru'.split(' ')) REG[r] = r.toUpperCase();
  MODE = { pick: X('Popular', 'Popüler'), win: X('Best win rate', 'Kazandıran') };
  MOD = {
    5008: ['AdaptiveForce', X('Adaptive force', 'Uyarlanabilir güç')],
    5005: ['AttackSpeed', X('Attack speed', 'Saldırı hızı')],
    5007: ['CDRScaling', X('Ability haste', 'Yetenek hızı')],
    5010: ['MovementSpeed', X('Move speed', 'Hareket hızı')],
    5001: ['HealthScaling', X('Scaling health', 'Seviyeyle artan can')],
    5011: ['HealthPlus', X('Health', 'Can')],
    5013: ['Tenacity', X('Tenacity and slow resist', 'Sıkılık')],
  };
  PH = {
    enemies: [X('Type: yas lee jinx', 'Yaz: yas lee jinx'), X('Enemies', 'Rakipler')],
    allies: [X('Type names', 'İsim yaz'), X('Your team', 'Takımın')],
    bans: [X('Banned in this game', 'Bu maçta banlananlar'), X('Bans', 'Banlar')],
    used: [
      X('Fearless series only: picks here can’t be played again', 'Sadece Fearless seride: burada olan tekrar seçilemez'),
      X('Played earlier', 'Önceki maçlar'),
    ],
  };
  $('#q').placeholder = X('Search', 'Ara');
  $('#q').setAttribute('aria-label', X('Search player#tag or champion', 'Oyuncu#etiket veya şampiyon ara'));
  $('#sum').title = X('Rank, patch, region', 'Lig, yama, bölge');
}
// Turkish versions of server messages
const ERR = {
  'No data for these filters': 'Bu filtrelerle veri yok',
  'Not enough games for these filters': 'Bu filtrelerle yeterli maç yok',
  'Lolalytics has too few games for this matchup': 'Lolalytics bu eşleşme için yeterli maç bulamadı',
  'Could not reach Lolalytics or Riot': 'Lolalytics veya Riot sunucusuna ulaşılamadı',
  'No data found on the page. Lolalytics may have changed its layout':
    'Sayfada veri bulunamadı. Lolalytics sayfa yapısını değiştirmiş olabilir',
  'No synergy data': 'Takım uyumu verisi yok',
  'Player not found': 'Oyuncu bulunamadı',
  'Could not reach OP.GG': 'OP.GG’ye ulaşılamadı',
  'OP.GG could not answer. Try again in a moment': 'OP.GG yanıt veremedi. Biraz sonra yeniden dene',
  'OP.GG sent an unexpected reply': 'OP.GG beklenmedik bir yanıt gönderdi',
  'Could not check for updates. Try again later': 'Güncellemeler kontrol edilemedi. Biraz sonra yeniden dene',
  'Could not reach the LoL Wiki': 'LoL Wiki’ye ulaşılamadı',
  'The wiki has no page for this yet': 'Wiki’de bunun için henüz sayfa yok',
  'Could not reach Leaguepedia': 'Leaguepedia’ya ulaşılamadı',
  'Leaguepedia is busy. Try again in a moment': 'Leaguepedia yoğun. Biraz sonra yeniden dene',
  'This key cannot be used': 'Bu tuş kullanılamıyor',
  'Another app already uses this key': 'Bu tuşu başka bir uygulama kullanıyor',
  'Updates work in the installed app': 'Güncelleme, kurulu uygulamada çalışır',
  'The update file is not valid': 'Güncelleme dosyası geçerli değil',
  'An update is already running': 'Güncelleme zaten sürüyor',
  'This copy is a git clone. Run git pull instead': 'Bu kopya git ile indirilmiş. git pull komutunu kullan',
  'Feather is already up to date': 'Feather zaten güncel',
};
const err = m => (/^[\w.]+ \d{3}$/.test(m) ? X('The statistics could not be loaded', 'İstatistikler yüklenemedi') : (TR && ERR[m]) || m);
const S = Object.assign(
  {
    tier: 'emerald_plus',
    patch: '',
    region: 'all',
    lane: 'middle',
    lang: 'en_US',
    pool: [],
    poolOnly: false,
    play: 'solo',
    start: 'home',
    preg: 'euw',
    recent: [],
    favs: [],
    opp: 1,
    auto: true,
    fx: false,
    top: false,
    key: 'F9',
    size: 0.85,
    skin: 'new',
    main: null,
    train: null,
    duel: null,
    lp: {},
    winter: 'off',
    prac: null,
    es: 'all',
    lb: '',
    ar: 'all',
    mh: 'champs',
    saved: {},
    allies: [],
    bans: [],
    used: [],
    enemies: [],
    locks: {},
    alocks: {},
    mode: 'pick',
    mix: 1,
    own: false,
    rec: false,
    lobby: false,
    log: [],
  },
  (() => {
    try {
      return JSON.parse(localStorage.feather);
    } catch {}
  })(),
);
if (!S.ui) {
  S.ui = 2;
  S.start = 'home';
}
if (S.ui < 3) {
  // 2.10 starts without background effects. Turn them back on in Settings
  S.ui = 3;
  S.fx = false;
  S.winter = 'off';
  delete S.lite;
}
const save = () => {
  try {
    localStorage.feather = JSON.stringify(S);
  } catch {}
};
let M,
  bySlug = {},
  seq = 0,
  sel = 0;
const f = (x, k = 1) => Number(x || 0).toLocaleString(TR ? 'tr-TR' : 'en-US', { minimumFractionDigits: k, maximumFractionDigits: k });
const pc = (x, k = 1) => (TR ? '%' + f(x, k) : f(x, k) + '%');
const kn = n =>
  n >= 1e6 ? f(n / 1e6) + X('M', ' Mn') : n >= 1e4 ? f(n / 1e3, 0) + X('K', ' B') : Number(n || 0).toLocaleString(TR ? 'tr-TR' : 'en-US');
const sg = (x, k = 1) => (x >= 0 ? '+' : '−') + f(Math.abs(x), k),
  cl = x => (x > 0.3 ? 'g' : x < -0.3 ? 'b' : 'm');
const dd = () => `https://ddragon.leagueoflegends.com/cdn/${M.v}/img/`,
  CI = 'https://ddragon.leagueoflegends.com/cdn/img/';
const im = (src, n, s, c = '') =>
  `<img src="${esc(src)}" width="${s}" height="${s}" alt="${esc(n)}" title="${esc(n)}" class="${c}" loading="lazy">`;
const nm = id => M.champs[id]?.n || '?';
const champ = (id, s) => im(dd() + 'champion/' + (M.champs[id]?.i || 'Ahri') + '.png', nm(id), s);
const tipped = (html, kind, id) => html.replace(/ title="[^"]*"/, ` data-tip="${kind}:${id}"`);
const item = (id, s = 40) => tipped(im(dd() + 'item/' + id + '.png', M.items[id] || id, s), 'i', id);
const link = (id, lane, vs) => `#/c/${M.champs[id]?.s}${vs ? '/vs/' + M.champs[vs]?.s : ''}${lane ? '?lane=' + lane : ''}`;
// Asks backend.js for data and translates its error messages
const ask = (path, params) =>
  backend.ask(path, params).catch(e => {
    throw Object.assign(Error(err(e.message)), { raw: e.message });
  });
const jc = new Map();
async function api(p, o = {}) {
  const q = new URLSearchParams({ tier: S.tier, region: S.region });
  if (S.patch) q.set('patch', S.patch);
  for (const k in o) if (o[k]) q.set(k, o[k]);
  const u = p + '?' + q;
  const h = jc.get(u);
  if (h && Date.now() - h.t < 6e5) return h.p;
  const pr = ask(p, Object.fromEntries(q));
  jc.delete(u);
  jc.set(u, { t: Date.now(), p: pr });
  if (jc.size > 60) jc.delete(jc.keys().next().value);
  pr.catch(() => jc.delete(u));
  return pr;
}
const norm = s =>
  s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
// What players call champions when there is no time to type the name
const NICK = Object.fromEntries(
  `aatrox:aa atx|ahri:fox|akali:aka|akshan:aks|alistar:ali cow|amumu:mumu|anivia:bird|annie:tibbers|aphelios:aph phel|aurelionsol:asol as sol|azir:bird2|belveth:bv bel
  blitzcrank:bc blitz bltz robot|caitlyn:cait cat|camille:cam|cassiopeia:cass casio|chogath:cho cg|darius:dar|diana:di|draven:drav|drmundo:mundo dm|ekko:ek|elise:spider
  evelynn:eve evel|ezreal:ez ezz|fiddlesticks:fiddle fid fs|fizz:fish|galio:gal|gangplank:gp gank|garen:gar|gragas:grag gg|graves:gr|hecarim:hec heca|heimerdinger:heimer donger dinger
  irelia:ire|jarvaniv:j4 jarvan jiv|jayce:jay|kaisa:ks2 kai|kalista:kali|karma:kar|karthus:karth|kassadin:kass kas|katarina:kat kata|kayle:kay|kennen:ken|khazix:kz kha k6 zix|kogmaw:kog km
  ksante:ks santa|leblanc:lb|leesin:lee ls|leona:leo|lillia:lil|lissandra:liss lis|lucian:luc|malphite:malph rock|malzahar:malz mal|maokai:mao tree|masteryi:yi my|missfortune:mf
  monkeyking:wukong wk wu|mordekaiser:mord morde|morgana:morg|nautilus:naut|nidalee:nid|nilah:nil|nocturne:noc|nunu:nw willump|olaf:ol|orianna:ori|ornn:orn|pantheon:panth|poppy:pop
  qiyana:qi|quinn:qn|reksai:rek rs|renekton:renek rene croc|rengar:reng rgar|rumble:rum|samira:sam|sejuani:sej|senna:sen|seraphine:sera seraph|shaco:clown|shyvana:shyv|sivir:siv|skarner:skar
  soraka:raka soka|syndra:syn|tahmkench:tk tahm kench|taliyah:tali|teemo:satan|tristana:trist|tryndamere:tryn trynd trynda|twistedfate:tf|twitch:rat|udyr:ud|varus:var|veigar:veig|velkoz:vk vel
  viktor:vik|vladimir:vlad|volibear:voli bear|warwick:ww|xayah:xay|xerath:xer|xinzhao:xin xz|yasuo:yas|yone:yon|yunara:yun|zilean:zil|ziggs:zig|zyra:zy`
    .split(/[|\n]/)
    .flatMap(x => {
      const [id, names] = x.trim().split(':');
      return names.split(' ').map(n => [n, id]);
    }),
);
/** One letter wrong, missing, doubled or swapped with its neighbor */
function almost(a, b) {
  if (a == b) return true;
  let i = 0;
  while (i < a.length && a[i] == b[i]) i++;
  return (
    a.slice(i + 1) == b.slice(i + 1) ||
    a.slice(i + 1) == b.slice(i) ||
    a.slice(i) == b.slice(i + 1) ||
    (a[i] == b[i + 1] && a[i + 1] == b[i] && a.slice(i + 2) == b.slice(i + 2))
  );
}
/** The letters of q in order, starting with the same one: bltz for Blitzcrank */
function skips(q, n) {
  if (q[0] != n[0]) return false;
  let k = 0;
  for (const c of n) if (c == q[k]) k++;
  return k == q.length;
}
function match(q) {
  q = norm(q);
  if (!q) return [];
  const all = Object.keys(M.champs).map(id => ({
      id: +id,
      n: norm(M.champs[id].n),
      w: M.champs[id].n.split(/[ '.&]+/).map(norm),
      i: M.champs[id].i.toLowerCase(),
    })),
    rank = f =>
      all
        .map(c => [c, f(c)])
        .filter(x => x[1] < 9)
        .sort((a, b) => a[1] - b[1] || a[0].n.localeCompare(b[0].n))
        .slice(0, 6)
        .map(x => x[0].id),
    sure = rank(c =>
      c.n == q || NICK[q] == c.i ? 0 : c.n.startsWith(q) ? 1 : c.w.some(x => x.startsWith(q)) ? 2 : c.n.includes(q) ? 3 : 9,
    );
  if (sure.length || q.length < 2) return sure;
  // Nothing fits as written: a typo first, then letters left out
  return rank(c =>
    q.length > 3 && [c.n, ...c.w].some(x => [q.length - 1, q.length, q.length + 1].some(k => almost(q, x.slice(0, k))))
      ? 1
      : skips(q, c.n)
        ? 2 + c.n.length / 100
        : 9,
  );
}
function finder(inp, drop, go, fast) {
  let l = [],
    i = 0;
  const close = () => {
      l = [];
      drop.innerHTML = '';
    },
    draw = () =>
      (drop.innerHTML = l
        .map((id, k) => `<button data-k="${k}" class="${k == i ? 'on' : ''}" tabindex="-1">${champ(id, 28)}${esc(nm(id))}</button>`)
        .join(''));
  inp.oninput = () => {
    l = match(inp.value);
    i = 0;
    draw();
  };
  inp.onkeydown = e => {
    if (fast && e.key == ' ') {
      e.preventDefault();
      const v = norm(inp.value);
      if (v.length < 2) return;
      if (fast.rest(v)) {
        inp.value = '';
        close();
        return;
      }
      if (l.length) {
        const id = l[i];
        inp.value = '';
        close();
        go(id);
      }
      return;
    }
    if (fast && e.key == 'Backspace' && !inp.value) return fast.undo();
    if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
      e.preventDefault();
      i = (i + (e.key == 'ArrowDown' ? 1 : l.length - 1)) % (l.length || 1);
      draw();
    } else if (e.key == 'Enter' && l.length) {
      const id = l[i];
      inp.value = '';
      close();
      go(id);
    } else if (e.key == 'Escape') {
      inp.value = '';
      close();
    }
  };
  drop.onmousedown = e => {
    const b = e.target.closest('button');
    if (b) {
      e.preventDefault();
      const id = l[b.dataset.k];
      inp.value = '';
      close();
      go(id);
    }
  };
  inp.onblur = close;
}

const art = (id, k, skin = 0) =>
  `<img src="${CI}champion/${k}/${esc(M.champs[id]?.i)}_${skin}.jpg" alt="" data-fb="${dd()}champion/${esc(M.champs[id]?.i)}.png">`;
const face = (id, s) => im(dd() + 'champion/' + (M.champs[id]?.i || '') + '.png', nm(id), s, 'face');
// Skins of the champions on the home page and their own pages. Until they are known, or when one has no picture, the classic one shows.
// A random skin is drawn once per start, so it does not change while you look at it
const skins = {},
  draw = Math.random();
const skinOf = id => skins[S.skin + id] || 0;
const learnSkins = (ids, kind = 'loading') =>
  S.skin != 'off' &&
  Promise.race([
    new Promise(r => setTimeout(r, 1500)),
    Promise.all(
      ids.map(async id => {
        const at = S.skin + id,
          i = M.champs[id].i;
        if (at in skins) return;
        const L = (await ask(`skin/${M.v}/${i}`).catch(() => null))?.data;
        if (!L) return;
        const n = L[S.skin == 'mix' ? Math.floor(((draw * (+id + 7)) % 1) * L.length) : 0] || 0,
          p = new Image();
        p.src = `${CI}champion/${kind}/${i}_${n}.jpg`;
        await p.decode().then(
          () => (skins[at] = n),
          () => (skins[at] = 0),
        );
      }),
    ),
  ]);
/** The picture behind a champion's name. A skin that is not known yet takes over once it has loaded, so the page never waits */
const heroArt = id => {
  const n = skinOf(id);
  if (!n)
    Promise.resolve(learnSkins([id], 'splash')).then(() => {
      const box = $('.hero .art');
      if (skinOf(id) && box?.dataset.of == id) box.outerHTML = heroArt(id);
    });
  return `<div class="art ${n ? 'skin' : ''}" data-of="${id}">${art(id, 'splash', n)}</div>`;
};
/** The one look for errors and empty pages: a title, a line of help and what to do next */
const oops = (title, text = '', next = `<button class="btn main" data-retry>${X('Try again', 'Yeniden dene')}</button>`, id = 0) =>
  `<div class="panel oops">${id ? `<div class="oa">${art(id, 'splash')}</div>` : '<img src="/icon.svg" width="54" height="54" alt="">'}<div><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="row wrap">${next}</div></div></div>`;
const fail = e => oops(e.message);
const tabs = (o, on, at) =>
  `<div class="tabs">${Object.entries(o)
    .map(([k, v]) => `<button data-${at}="${k}" class="${k == on ? 'on' : ''}">${v}</button>`)
    .join('')}</div>`;
const loader = () =>
  `<div class="load" role="status" aria-label="${X('Loading', 'Yükleniyor')}"><svg viewBox="0 0 200 90"><path class="ln" pathLength="1" d="M6 62C24 34 36 34 40 54s18 18 30-6 24-12 24 6 18 14 30-6 24-10 26 6 18 12 32-4"/><g class="q"><path d="M0 0C3-14 14-34 38-42c-1 12-6 20-13 25l-7 1 4 1C14-6 7-4 3-4Z"/></g></svg></div>`;
const MODES = ['tier', 'aram', 'mayhem', 'arena', 'tft'];
const sorry = r =>
  r.stale
    ? `<p class="m" style="margin-top:30px">${X('Lolalytics did not respond. Showing the last saved data.', 'Lolalytics yanıt vermedi, kayıtlı son veri gösteriliyor.')}</p>`
    : '';
const isDraft = () => ['solo', 'comp'].includes(route().a[0]);
const TC = { S: '#ffcf70', A: '#c9a6ff', B: '#86b8ff', C: '#8fd6b4', D: '#a5a1b3' };
const badge = t => `<em class="tg" style="--c:${TC[t[0]] || TC.D}">${esc(t)}</em>`;
const amb = src => {
  const i = $('#amb img');
  if (src && i.dataset.s != src) {
    i.dataset.s = src;
    i.src = src;
    i.hidden = false;
  }
};
const ambc = id => amb(dd() + 'champion/' + M.champs[id]?.i + '.png');
const route = () => {
  const [p, q] = (location.hash.slice(2) || '').split('?');
  return { a: p.split('/'), q: new URLSearchParams(q) };
};

function chrome() {
  const { a } = route(),
    p = a[0] || '',
    dr = isDraft() || p == 'prac' || p == 'teams',
    ch = p == 'c',
    ti = MODES.includes(p) && !a[1];
  $('#sub').hidden = !(dr || ch || ti);
  $('#sb').style.visibility = p || S.main ? '' : 'hidden';
  $('#modes').innerHTML = dr
    ? `<div class="tabs"><a href="#/solo" class="${p == 'solo' ? 'on' : ''}">Solo Q</a><a href="#/comp" class="${p == 'comp' ? 'on' : ''}">Competitive</a><a href="#/prac" class="${p == 'prac' ? 'on' : ''}">${X('Simulator', 'Simülatör')}</a><a href="#/teams" class="${p == 'teams' ? 'on' : ''}">${X('Compare', 'Karşılaştır')}</a></div>`
    : ti
      ? `<div class="tabs">${Object.entries({ tier: "Summoner's Rift", aram: 'ARAM', mayhem: 'ARAM: Mayhem', arena: 'Arena', tft: 'TFT' })
          .map(([k, t]) => `<a href="#/${k}" class="${k == p ? 'on' : ''}">${t}</a>`)
          .join('')}</div>`
      : '';
  if (!dr) $('#fx').innerHTML = '';
  $('#lanes').innerHTML = ch || isDraft() || p == 'tier' ? tabs(LN, ch ? curLane : S.lane, 'lane') : '';
  $('#nav').innerHTML =
    `<a class="${dr ? 'on' : ''}" href="#/${S.play}">Draft</a><a class="${MODES.includes(p) ? 'on' : ''}" href="#/tier">Tier list</a><a class="${p == 'ladder' ? 'on' : ''}" href="#/ladder">${X('Leaderboard', 'Sıralama')}</a><a class="${p == 'esports' ? 'on' : ''}" href="#/esports">${X('Esports', 'Espor')}</a><a class="${p == 'patch' ? 'on' : ''}" href="#/patch">${X('Patch notes', 'Yama notları')}</a><a class="${p == 'live' ? 'on' : ''}" href="#/live">${X('Live game', 'Canlı maç')}</a><a class="${p == 'train' ? 'on' : ''}" href="#/train">${X('Training', 'Antrenman')}</a>${upd?.available ? `<a class="upd" href="#/settings">${X('Update ready', 'Güncelleme var')}</a>` : ''}`;
  const cur = M.v.split('.').slice(0, 2),
    pa = [
      ['', X('Current', 'Güncel')],
      ['7', X('Last 7 days', 'Son 7 gün')],
      ['14', X('Last 14 days', 'Son 14 gün')],
      ['30', X('Last 30 days', 'Son 30 gün')],
    ];
  if (cur[1] > 1) pa.push([cur[0] + '.' + (cur[1] - 1), cur[0] + '.' + (cur[1] - 1)]);
  if (!pa.some(x => x[0] == S.patch)) S.patch = '';
  const sl = (k, o, l) =>
      `<label>${l}<select data-f="${k}">${o.map(([v, t]) => `<option value="${v}" ${v == S[k] ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`,
    E = Object.entries;
  $('#pop').innerHTML =
    sl('tier', E(TIER), X('Rank', 'Lig')) + sl('patch', pa, X('Patch', 'Yama')) + sl('region', E(REG), X('Region', 'Bölge'));
  // Only these pages use the rank, patch and region filter
  $('details.set').hidden = !(dr || ch || p == 'tier' || (!p && !S.main));
  $('#sum').innerHTML = `${S.tier == 'all' ? '' : emblem(S.tier, 24)}${TIER[S.tier]}${S.region == 'all' ? '' : flag(S.region, 20)}`;
  $('#gear').className = p == 'settings' ? 'on' : '';
  $('#gear').title = X('Settings', 'Ayarlar');
  $('#back').title = X('Back (Alt and left arrow)', 'Geri (Alt ve sol ok)');
  $('#back').setAttribute('aria-label', X('Back', 'Geri'));
  $('#me').innerHTML = S.main
    ? `<a href="${esc(plink(S.main))}" title="${esc(S.main.name)}" aria-label="${X('My account', 'Hesabım')}">${icon(S.main.icon, 36)}</a>`
    : '';
}
$('#pop').onchange = e => {
  S[e.target.dataset.f] = e.target.value;
  save();
  render();
};
let curLane = '';
