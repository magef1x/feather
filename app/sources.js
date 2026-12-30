// Everything Feather reads from the outside: Lolalytics, OP.GG, Leaguepedia, the LoL Wiki, the running game and Riot's Data Dragon.
// The page itself never touches the network. native.http() does, and it only accepts these services.
const native = { http: null, live: null, version: '0' };
export const useNative = n => Object.assign(native, n);
const GAP = 250; // minimum spacing between requests to Lolalytics (ms)

export const LANES = ['top', 'jungle', 'middle', 'bottom', 'support'];
export const TIERS = [
  'all',
  'iron',
  'bronze',
  'silver',
  'gold',
  'gold_plus',
  'platinum',
  'platinum_plus',
  'emerald',
  'emerald_plus',
  'diamond',
  'diamond_plus',
  'master',
  'master_plus',
  'grandmaster',
  'grandmaster_plus',
  'challenger',
];
export const REGIONS = ['all', 'tr', 'euw', 'eune', 'na', 'kr', 'br', 'jp', 'lan', 'las', 'oce', 'ru', 'vn', 'tw', 'sg', 'me'];

// ---------- lolalytics ----------
let next = 0;
const get = async (url, body) => {
  const r = await native.http(url, body ?? null);
  if (r.status < 200 || r.status > 299) throw new Error(`${new URL(url).hostname} ${r.status}`);
  return r.text;
};
const politeGet = async url => {
  const wait = Math.max(0, next - Date.now());
  next = Date.now() + wait + GAP;
  if (wait) await new Promise(r => setTimeout(r, wait));
  return get(url);
};

// The site embeds its data as Qwik JSON: objects point to each other with base-36 indexes.
export function decode(html) {
  const m = html.match(/<script type="qwik\/json">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('No data found on the page. Lolalytics may have changed its layout');
  const { objs } = JSON.parse(m[1]),
    seen = new Map();
  const ref = k => {
    const i = parseInt(k, 36);
    if (seen.has(i)) return seen.get(i);
    const v = objs[i];
    if (Array.isArray(v)) {
      const a = [];
      seen.set(i, a);
      for (const x of v) a.push(ref(x));
      return a;
    }
    if (v && typeof v === 'object') {
      const o = {};
      seen.set(i, o);
      for (const q in v) o[q] = ref(v[q]);
      return o;
    }
    const s = typeof v === 'string' && v.charCodeAt(0) < 32 ? undefined : v;
    seen.set(i, s);
    return s;
  };
  return objs.flatMap((v, i) => (v && typeof v === 'object' && !Array.isArray(v) ? [ref(i.toString(36))] : []));
}
const page = async (p, q) => decode(await politeGet(`https://lolalytics.com/lol/${p}?${new URLSearchParams(q)}`));

export async function tierlist(q, mode = '') {
  const o = await page(`tierlist/${mode && mode + '/'}`, q);
  const nav = o.find(v => v.navStats)?.navStats;
  const rows = o
    .filter(v => v.row && v.cid && 'wr' in v.row)
    .map(({ cid, row: r }) => ({
      id: cid,
      rank: r.rank,
      tier: r.tier,
      lane: r.lane,
      share: r.pctLane,
      wr: r.wr,
      d: r.avgWrDelta,
      pr: r.pr,
      br: r.br,
      n: r.games,
    }));
  if (!rows.length) throw new Error('No data for these filters');
  return { avg: nav?.avgWr, games: nav?.analysed, rows };
}

export async function champion(slug, vs, q) {
  const o = await page(vs ? `${slug}/vs/${vs}/build/` : `${slug}/build/`, q);
  const b = o.find(v => v.header?.n && v.analysed);
  if (!b?.header?.n) throw new Error(vs ? 'Lolalytics has too few games for this matchup' : 'Not enough games for these filters');
  const cut = (a, k) => (a || []).slice(0, k);
  const enemy = {};
  for (const l of LANES) enemy[l] = (b.enemy?.[l] || []).filter(r => r[5] >= 30);
  return {
    header: b.header,
    lanes: b.nav?.lanes,
    summary: b.summary,
    runes: b.runes?.stats,
    enemy,
    boots: cut(b.boots, 6),
    start: cut(b.startSet, 5),
    spells: cut(b.spells, 5),
    order: cut(b.skillOrder, 3),
    items: [1, 2, 3, 4, 5].map(i => cut(b['item' + i], 25)),
    graph: b.graph && { dates: b.graph.dates, wr: b.graph.wr },
    time: b.sidebar?.time && { n: b.sidebar.time.time, w: b.sidebar.time.timeWin },
  };
}

// ARAM and Arena builds
export async function modeBuild(mode, slug) {
  const b = (await page(`${slug}/${mode}/build/`, {})).find(v => v.header?.n && v.analysed);
  if (!b) throw new Error('Not enough games for these filters');
  if (mode === 'aram') return { header: b.header, summary: b.summary };
  const partners = Object.values(b.team || {})
    .flat()
    .filter(x => x[5] >= 60);
  return {
    header: b.header,
    prismatic: (b.prismatic || []).slice(0, 30),
    items: (b.items || []).slice(0, 40),
    team: partners.sort((x, y) => y[1] - x[1]).slice(0, 16),
  };
}

// Synergy: how a champion does with teammates in every lane
export async function team(slug, q) {
  const j = JSON.parse(
    await politeGet(
      'https://a1.lolalytics.com/mega/?' + new URLSearchParams({ ep: 'build-team', v: 1, queue: 'ranked', region: 'all', ...q, c: slug }),
    ),
  );
  if (!j.team) throw new Error('No synergy data');
  return { team: Object.fromEntries(LANES.map(l => [l, (j.team[l] || []).filter(x => x[5] >= 30)])) };
}

// ---------- OP.GG: player profiles ----------
// OP.GG's public MCP endpoint answers with class definitions followed by nested constructor calls, e.g.
//   class TierInfo: tier,division,lp
//   TierInfo("GOLD",2,40)
export function parseReply(text) {
  const split = text.indexOf('\n\n'),
    defs = {};
  for (const l of text.slice(0, split).split('\n')) {
    const m = l.match(/^class (\w+): (.*)$/);
    if (m) defs[m[1]] = m[2].split(',');
  }
  const t = text.slice(split).trim(),
    tok = /\s*("(?:[^"\\]|\\.)*"|[\w.+-]+|[()[\],])/y;
  let cur;
  const next = () => {
    const m = tok.exec(t);
    cur = m && m[1];
  };
  const list = end => {
    const a = [];
    next();
    while (cur !== end) {
      a.push(value());
      if (cur === ',') next();
      else if (cur !== end) throw new Error('OP.GG sent an unexpected reply');
    }
    next();
    return a;
  };
  const value = () => {
    if (cur == null) throw new Error('OP.GG sent an unexpected reply');
    if (cur === '[') return list(']');
    if (cur[0] === '"') {
      const v = JSON.parse(cur);
      next();
      return v;
    }
    const w = cur;
    next();
    if (cur === '(') {
      const a = list(')');
      return Object.fromEntries((defs[w] || []).map((k, i) => [k, a[i] ?? null]));
    }
    return { null: null, None: null, true: true, True: true, false: false, False: false }[w] ?? (isNaN(w) ? null : Number(w));
  };
  next();
  return value();
}
async function opgg(name, args, fields) {
  const reply = await get(
    'https://mcp-api.op.gg/mcp',
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: { ...args, ...(fields && { desired_output_fields: fields }), client_app: 'Feather/' + native.version } },
    }),
  );
  const j = JSON.parse(reply.replace(/^(event:.*\n)?data: /, ''));
  const text = j.result?.content?.[0]?.text;
  if (j.error || j.result?.isError || !text)
    throw new Error(
      /not found/i.test(j.error?.message || text || '') ? 'Player not found' : 'OP.GG could not answer. Try again in a moment',
    );
  return text.startsWith('{') ? JSON.parse(text).data : parseReply(text).data;
}
const STATS =
  'stats.{kill,death,assist,champion_level,minion_kill,neutral_minion_kill,op_score,op_score_rank,result,total_damage_dealt_to_champions,largest_multi_kill}';
export async function player(region, game_name, tag_line, light) {
  const who = { region, game_name, tag_line },
    S = 'data.summoner.',
    G = 'data.game_history[].';
  const [p, m] = await Promise.all([
    opgg('lol_get_summoner_profile', who, [
      S + '{game_name,tagline,level,profile_image_url,updated_at,lp_histories}',
      S + 'ladder_rank.{rank,total}',
      S + 'league_stats[].{game_type,win,lose,is_hot_streak}',
      S + 'league_stats[].tier_info.{tier,division,lp}',
      S + 'previous_seasons[].season_id',
      S + 'previous_seasons[].tier_info.{tier,division,lp}',
      S + 'most_champions.champion_stats[].{id,play,win,lose,kill,death,assist}',
    ]),
    light
      ? null
      : opgg('lol_list_summoner_matches', { ...who, limit: 20 }, [
          G + '{id,created_at,game_length_second,game_type}',
          G + 'average_tier_info.{tier,division}',
          G + 'participants[].{champion_id,items[],spells[],position}',
          G + 'participants[].rune.{primary_rune_id,secondary_page_id}',
          G + 'participants[].' + STATS,
        ]).catch(() => null),
  ]);
  return { ...p.summoner, games: m?.game_history || [], gamesFailed: !m };
}
export const game = (region, game_id, created_at) =>
  opgg('lol_get_summoner_game_detail', { region, game_id, created_at }, [
    'data.game_detail.teams[].{key}',
    'data.game_detail.teams[].game_stat.{is_win,champion_kill,dragon_kill,baron_kill,tower_kill}',
    'data.game_detail.teams[].participants[].{champion_id,items[],position}',
    'data.game_detail.teams[].participants[].' + STATS,
    'data.game_detail.teams[].participants[].summoner.{game_name,tagline}',
  ]).then(d => d.game_detail);

const plain = t =>
  (t || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
export async function augments(champion_id, lang) {
  const d = await opgg('lol_list_aram_augments', { champion_id, lang }, ['data.augments[].{desc,id,name,performance,popular,tier}']);
  const best = new Map();
  for (const a of d.augments || []) if (!best.has(a.name)) best.set(a.name, { name: a.name, desc: plain(a.desc), score: a.performance });
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, 24);
}
export async function tft(lang) {
  const dd = 'https://ddragon.leagueoflegends.com';
  const v = JSON.parse(await get(dd + '/api/versions.json'))[0];
  const j = async f => JSON.parse(await get(`${dd}/cdn/${v}/data/${lang}/${f}.json`)).data;
  const [decks, champs, items, traits] = await Promise.all([
    opgg('tft_list_meta_decks', { limit: 30 }),
    j('tft-champion'),
    j('tft-item'),
    j('tft-trait'),
  ]);
  // Data Dragon keys some champions by path, so look them up by id
  const by = o => new Map(Object.values(o).map(x => [x.id, x]));
  const C = by(champs),
    I = by(items),
    T = by(traits);
  return decks.map(d => ({
    name: d.name[lang] || d.name.en_US || Object.values(d.name)[0],
    tier: d.stat.opTier,
    place: d.stat.label.avgPlacement,
    top4: d.stat.label.top4Rate * 100,
    win: d.stat.label.winRate * 100,
    traits: Object.entries(d.traits)
      .map(([k, n]) => ({ n, name: T.get(k)?.name }))
      .filter(t => t.name && t.n > 1)
      .sort((a, b) => b.n - a.n)
      .slice(0, 4),
    units: d.units
      .map(u => ({ c: C.get(u.key) || C.get(u.key.replace(/_[A-Za-z]+$/, '')), u }))
      .filter(x => x.c)
      .map(({ c, u }) => ({
        name: c.name,
        cost: c.cost ?? c.tier,
        img: c.image.icon || c.image.full,
        star: u.tier,
        items: (u.items || [])
          .map(k => I.get(k))
          .filter(Boolean)
          .map(i => ({ name: i.name, img: i.image.full })),
      }))
      .sort((a, b) => a.cost - b.cost),
  }));
}

// ---------- live game ----------
// Riot's Live Client Data API: the running game serves it on this computer only, read-only and without a login.
// Players who hide their name stay hidden; Feather shows only what the game itself reports.
export async function live() {
  const text = await native.live();
  const d = text ? JSON.parse(text) : null;
  if (!d?.allPlayers?.length) return { on: false };
  const id = p => ({
    name: p.riotIdGameName || (p.riotId || '').split('#')[0] || '',
    tag: p.riotIdTagLine || (p.riotId || '').split('#')[1] || '',
  });
  const me = id(d.activePlayer || {});
  const list = d.allPlayers
    .map(p => ({
      ...id(p),
      bot: !!p.isBot,
      team: p.team,
      champ: (p.rawChampionName || '').split('_').pop() || p.championName,
      pos: { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'middle', BOTTOM: 'bottom', UTILITY: 'support' }[p.position] || '',
    }))
    .map(p => ({ ...p, me: !!me.name && p.name === me.name && p.tag === me.tag }));
  return { on: true, mode: d.gameData?.gameMode || '', time: d.gameData?.gameTime || 0, players: list };
}

// ---------- Leaguepedia: professional drafts ----------
export async function esports() {
  const q = new URLSearchParams({
    action: 'cargoquery',
    format: 'json',
    limit: 300,
    tables: 'ScoreboardGames=SG,Tournaments=T,Leagues=L',
    join_on: 'SG.OverviewPage=T.OverviewPage,T.League=L.League',
    where: 'T.TournamentLevel="Primary"',
    order_by: 'SG.DateTime_UTC DESC',
    fields:
      'SG.MatchId=match,SG.Tournament=event,L.League_Short=league,SG.Team1=a,SG.Team2=b,SG.WinTeam=win,SG.DateTime_UTC=date,SG.Patch=patch,SG.Gamelength=length,SG.Team1Picks=ap,SG.Team2Picks=bp,SG.Team1Bans=ab,SG.Team2Bans=bb,SG.N_GameInMatch=n',
  });
  const j = JSON.parse(await get('https://lol.fandom.com/api.php?' + q));
  if (!j.cargoquery) throw new Error('Leaguepedia is busy. Try again in a moment');
  const list = t => (t || '').split(',').filter(x => x && x !== 'None');
  const matches = new Map();
  for (const { title: g } of j.cargoquery) {
    if (!matches.has(g.match))
      matches.set(g.match, { event: g.event, league: g.league, date: g.date.replace(' ', 'T') + 'Z', patch: g.patch, games: [] });
    // Team1 is always on the blue side
    matches.get(g.match).games.unshift({
      n: +g.n,
      a: g.a,
      b: g.b,
      win: g.win,
      length: g.length,
      ap: list(g.ap),
      bp: list(g.bp),
      ab: list(g.ab),
      bb: list(g.bb),
    });
  }
  return [...matches.values()];
}

// ---------- League of Legends Wiki: patch notes and champion history ----------
export async function wiki(page) {
  const q = new URLSearchParams({ action: 'parse', format: 'json', formatversion: 2, prop: 'text', disableeditsection: 1, page });
  const j = JSON.parse(await get('https://wiki.leagueoflegends.com/en-us/api.php?' + q));
  if (!j.parse) throw new Error('The wiki has no page for this yet');
  return j.parse.text.replace(/<img[^>]*>/g, '');
}

// ---------- Riot Data Dragon: names and image paths ----------
export async function meta(lang) {
  const dd = 'https://ddragon.leagueoflegends.com';
  const v = JSON.parse(await get(dd + '/api/versions.json'))[0];
  const j = async f => JSON.parse(await get(`${dd}/cdn/${v}/data/${lang}/${f}.json`));
  const [c, i, r, s] = await Promise.all(['champion', 'item', 'runesReforged', 'summoner'].map(j));
  const fix = { MonkeyKing: 'wukong' };
  return {
    v,
    champs: Object.fromEntries(
      Object.values(c.data).map(x => [
        x.key,
        { n: x.name, i: x.id, s: fix[x.id] || x.id.toLowerCase(), t: x.tags, ad: x.info.attack, ap: x.info.magic, df: x.info.defense },
      ]),
    ),
    items: Object.fromEntries(Object.entries(i.data).map(([k, x]) => [k, x.name])),
    runes: r.map(t => ({
      id: t.id,
      n: t.name,
      i: t.icon,
      slots: t.slots.map(z => z.runes.map(x => ({ id: x.id, n: x.name, i: x.icon }))),
    })),
    spells: Object.fromEntries(Object.values(s.data).map(x => [x.key, { n: x.name, i: x.id }])),
  };
}
