// Everything Feather reads from the outside: Lolalytics, OP.GG, Leaguepedia, the LoL Wiki, the running game and Riot's Data Dragon.
// The page itself never touches the network. native.http() does, and it only accepts these services.
import * as riot from './riot.js';
import * as olymps from './olymps.js';
const native = { http: null, live: null, version: '0' };
export const useNative = n => {
  Object.assign(native, n);
  riot.useHttp((...a) => native.http(...a));
  olymps.useHttp((...a) => native.http(...a));
};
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

const cut = (a, k) => (a || []).slice(0, k);
export async function champion(slug, vs, q) {
  const o = await page(vs ? `${slug}/vs/${vs}/build/` : `${slug}/build/`, q);
  const b = o.find(v => v.header?.n && v.analysed);
  if (!b?.header?.n) throw new Error(vs ? 'Lolalytics has too few games for this matchup' : 'Not enough games for these filters');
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
  if (mode === 'aram')
    return {
      header: b.header,
      summary: b.summary,
      boots: cut(b.boots, 5),
      start: cut(b.startSet, 5),
      spells: cut(b.spells, 6),
      items: [1, 2, 3, 4, 5].map(i => cut(b['item' + i], 10)),
    };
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
// Which professional player an account belongs to, as OP.GG lists it
export function pro(x) {
  if (!x?.nickname) return null;
  const t = x.current_pro_team,
    team = t?.pro_team?.acronym ? t.pro_team : null; // players without a team get a nameless one
  return {
    nick: x.nickname,
    pos: t?.position || '',
    team: team?.acronym || '',
    full: team?.name || '',
    logo: team?.image_url_dark_mode || team?.image_url || '',
  };
}
// The profile page knows more LP points than the MCP endpoint, and has new ones a few minutes earlier
async function lpHistory(region, name, tag) {
  const html = await get(`https://op.gg/lol/summoners/${region.toLowerCase()}/${encodeURIComponent(name + '-' + tag)}`);
  return (pageLists(html, 'lpHistories')[0] || []).map(x => ({
    created_at: x.created_at,
    tier_info: { tier: x.tier_info.tier, division: Number(x.tier_info.label?.match(/\d$/)?.[0]) || 1, lp: x.tier_info.lp },
  }));
}
export function addHistory(s, L) {
  s.lp_histories = L;
  const last = L.reduce((a, b) => (new Date(b.created_at) > new Date(a.created_at) ? b : a)),
    solo = s.league_stats?.find(x => /SOLO/.test(x.game_type));
  if (solo && new Date(last.created_at) > new Date(s.updated_at || 0)) {
    solo.tier_info = last.tier_info;
    s.updated_at = last.created_at;
  }
}
/** OP.GG's profile, completed with Riot's newest games and rank when there is a key. light is for lists of players */
export async function player(region, game_name, tag_line, light) {
  let base = null,
    failed;
  try {
    base = await opggPlayer(region, game_name, tag_line, light);
  } catch (e) {
    failed = e;
  }
  const more = () => withOlymps(base, region, game_name, tag_line);
  if (light || !riot.hasKey()) {
    if (failed) throw failed;
    return light ? base : more();
  }
  try {
    return await riot.addTo(base, region.toLowerCase(), game_name, tag_line);
  } catch (e) {
    if (failed) throw failed;
    return { ...(await more()), riot: e.message };
  }
}
// Olymps only adds to the answer, so it is never waited for long
const withOlymps = async (base, region, name, tag) =>
  olymps.addTo(
    base,
    await Promise.race([olymps.look(region, base.game_name || name, base.tagline || tag), new Promise(r => setTimeout(r, 5000, null))]),
  );
async function opggPlayer(region, game_name, tag_line, light) {
  const who = { region, game_name, tag_line },
    S = 'data.summoner.',
    G = 'data.game_history[].';
  const [p, m, lp] = await Promise.all([
    opgg('lol_get_summoner_profile', who, [
      S + '{game_name,tagline,level,profile_image_url,updated_at,lp_histories}',
      S + 'ladder_rank.{rank,total}',
      S + 'player.{nickname}',
      S + 'player.current_pro_team.{position,role}',
      S + 'player.current_pro_team.pro_team.{acronym,name,image_url,image_url_dark_mode}',
      S + 'league_stats[].{game_type,win,lose,is_hot_streak}',
      S + 'league_stats[].tier_info.{tier,division,lp}',
      S + 'previous_seasons[].season_id',
      S + 'previous_seasons[].tier_info.{tier,division,lp}',
      S + 'previous_season_tiers[].{season_id}',
      S + 'previous_season_tiers[].rank_entries[].{game_type}',
      S + 'previous_season_tiers[].rank_entries[].high_rank_info.{tier,division,lp}',
      S + 'current_season_high_tiers.rank_entries[].{game_type}',
      S + 'current_season_high_tiers.rank_entries[].high_rank_info.{tier,division,lp}',
      S + 'most_champions.champion_stats[].{id,play,win,lose,kill,death,assist}',
    ]),
    light
      ? null
      : opgg('lol_list_summoner_matches', { ...who, limit: 20 }, [
          G + '{id,created_at,game_length_second,game_type}',
          G + 'average_tier_info.{tier,division}',
          G + 'participants[].{champion_id,items[],spells[],position,team_key}',
          G + 'participants[].rune.{primary_rune_id,secondary_page_id}',
          G + 'participants[].' + STATS,
          G + 'participants[].stats.{gold_earned}',
          G + 'teams[].{key}',
          G + 'teams[].game_stat.{champion_kill}',
        ]).catch(() => null),
    light ? null : lpHistory(region, game_name, tag_line).catch(() => null),
  ]);
  if (lp?.length) addHistory(p.summoner, lp);
  p.summoner.pro = pro(p.summoner.player);
  return { ...p.summoner, games: m?.game_history || [], gamesFailed: !m };
}
export const game = (region, game_id, created_at) =>
  riot.isRiotId(game_id) ? riot.detail(region.toLowerCase(), game_id) : opggGame(region, game_id, created_at);
const opggGame = (region, game_id, created_at) =>
  opgg('lol_get_summoner_game_detail', { region, game_id, created_at }, [
    'data.game_detail.teams[].{key}',
    'data.game_detail.teams[].game_stat.{is_win,champion_kill,dragon_kill,baron_kill,tower_kill}',
    'data.game_detail.teams[].participants[].{champion_id,items[],position}',
    'data.game_detail.teams[].participants[].' + STATS,
    'data.game_detail.teams[].participants[].summoner.{game_name,tagline}',
  ]).then(d => d.game_detail);

// OP.GG's public ladder page, 100 players at a time
export function parseLadder(html) {
  const text = t =>
    t
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&#x27;/g, "'")
      .replace(/&quot;/g, '"')
      .trim();
  return [...html.matchAll(/<tr id="[^"]*"[\s\S]*?<\/tr>/g)].flatMap(([row]) => {
    const td = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1]),
      who = row.match(/href="\/lol\/summoners\/\w+\/([^"]+)"/)?.[1];
    if (!who || td.length < 7) return [];
    const full = decodeURIComponent(text(who)),
      cut = full.lastIndexOf('-'),
      num = t => Number(text(t || '').replace(/\D/g, '')) || 0;
    return {
      rank: num(td[0]),
      name: full.slice(0, cut),
      tag: full.slice(cut + 1),
      icon: Number(row.match(/profileIcon(\d+)/)?.[1]) || 29,
      pro: row.includes('PROGAMER'),
      tier: text(td[2].match(/<div[^>]*>([^<]+)/)?.[1] || '').toUpperCase(),
      lp: num(td[3]),
      champs: [...td[4].matchAll(/data-tooltip-content="([^"]+)"/g)].map(x => text(x[1])),
      win: num(td[6].match(/>([\d,]+)(?:<!-- -->)?W</)?.[1]),
      lose: num(td[6].match(/>([\d,]+)(?:<!-- -->)?L</)?.[1]),
    };
  });
}
export async function ladder(region, page) {
  const players = parseLadder(await get('https://op.gg/lol/leaderboards/tier?' + new URLSearchParams({ region, page })));
  if (!players.length) throw new Error('OP.GG sent an unexpected reply');
  let cut = null;
  if (page === 1) {
    // The LP needed for the top tiers comes with any profile of that region
    const p = await opgg(
      'lol_get_summoner_profile',
      { region: region.toUpperCase(), game_name: players[0].name, tag_line: players[0].tag },
      ['data.summoner.league_stats[].{game_type}', 'data.summoner.league_stats[].high_leagues[].{key,lp_threshold,current_count}'],
    ).catch(() => null);
    const L = p?.summoner?.league_stats?.find(x => /SOLO/.test(x.game_type))?.high_leagues || [],
      of = k => {
        const x = L.find(l => l.key === k);
        return x && { lp: x.lp_threshold, n: x.current_count };
      };
    if (L.length) cut = { challenger: of('CHALLENGER'), grandmaster: of('GRANDMASTER') };
  }
  return { players, cut };
}

const plain = t =>
  (t || '')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/(^|\s)\?%?(?=[\s.,])/g, '$1') // OP.GG leaves a question mark where a number is unknown
    .replace(/\s+/g, ' ')
    .replace(/ ([.,])/g, '$1')
    .trim();
// OP.GG's pages carry their data as pieces of one long text. Finds every list stored under a name.
export function pageLists(html, name) {
  const text = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map(m => JSON.parse(m[1])).join(''),
    out = [];
  for (let i = -1; (i = text.indexOf(`"${name}":[`, i + 1)) >= 0;) {
    const from = i + name.length + 3;
    let depth = 0,
      quoted = false,
      k = from;
    for (; k < text.length; k++) {
      const c = text[k];
      if (quoted) {
        if (c === '\\') k++;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === '[' || c === '{') depth++;
      else if ((c === ']' || c === '}') && !--depth) break;
    }
    try {
      out.push(JSON.parse(text.slice(from, k + 1)));
    } catch {}
  }
  return out;
}
const modePage = (path, lang) => get(`https://op.gg/${lang === 'tr_TR' ? 'tr/' : ''}lol/modes/${path}`);
const RARITY = { 1: 'silver', 4: 'gold', 8: 'prismatic' };
const augment = a => ({
  id: a.id,
  name: a.name,
  tier: a.tier,
  rarity: RARITY[a.rarity ?? a.rareity],
  icon: (a.largeIcon || a.image_url || '').split('?')[0],
  desc: plain(a.desc || a.tooltip),
  ...(a.pick_rate != null && { pick: a.pick_rate, n: Number(String(a.play).replace(/\D/g, '')) }),
});
const augmentList = html => {
  const L = pageLists(html, 'data').find(x => x[0]?.performance != null && x[0].name) || [];
  // Best first. The score itself is not kept
  return L.map(a => [a, augment(a)])
    .filter(x => x[1].rarity && x[1].name)
    .sort((a, b) => a[0].tier - b[0].tier || b[0].performance - a[0].performance)
    .map(x => x[1]);
};
// ARAM: Mayhem, which Lolalytics does not cover
export async function mayhem(lang) {
  const html = await modePage('aram-mayhem', lang),
    champs = pageLists(html, 'champions').find(x => x.length > 100 && x[0].rank) || [],
    augs = augmentList(html);
  if (!champs.length || !augs.length) throw new Error('OP.GG sent an unexpected reply');
  return { champs: champs.map(c => ({ id: c.id, tier: c.tier, rank: c.rank })), augs };
}
const itemLists = html => {
  const L = pageLists(html, 'data').filter(x => Array.isArray(x[0]?.ids)),
    of = test => (L.find(x => test(x[0])) || []).map(x => ({ ids: x.ids, n: x.play, pick: x.pick_rate })).sort((a, b) => b.n - a.n),
    single = L.filter(x => x[0].metaItem);
  return {
    sets: of(x => x.metaBuildItems),
    start: of(x => x.metaStarterItems),
    single: single.map(x => x.map(y => ({ id: y.ids[0], n: y.play, pick: y.pick_rate })).sort((a, b) => b.n - a.n)),
  };
};
const section = (html, from) => {
  const i = html.indexOf(from);
  return i < 0 ? '' : html.slice(i, html.indexOf('</table>', i));
};
const skillOrder = html => {
  const L = [...section(html, 'SkillOrder Table').matchAll(/>([QWER])</g)].map(x => x[1]);
  return { first: L.slice(0, 3), order: L.slice(3) };
};
export async function mayhemBuild(slug, lang) {
  const [build, items, augs] = await Promise.all(['build', 'items', 'augments'].map(p => modePage(`aram-mayhem/${slug}/${p}`, lang)));
  return {
    champ: (pageLists(build, 'champions').find(x => x.length > 100) || []).map(c => ({ id: c.id, tier: c.tier, rank: c.rank })),
    spells: [...section(build, 'SummonerSpells Table').matchAll(/spell\/(\w+)\.png/g)]
      .map(x => x[1])
      .filter((x, i, a) => a.indexOf(x) === i),
    skills: skillOrder(build),
    items: itemLists(items),
    augs: augmentList(augs),
  };
}
export async function arenaMore(slug, lang) {
  const [a, i, b] = await Promise.all(['augments', 'items', 'build'].map(p => modePage(`arena/${slug}/${p}`, lang)));
  return {
    // Most picked first. OP.GG sends win rates too, which Riot does not allow showing
    augs: ['1', '4', '8'].flatMap(k => (pageLists(a, k)[0] || []).sort((x, y) => y.pick_rate - x.pick_rate).map(augment)),
    items: itemLists(i),
    skills: skillOrder(b),
  };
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

/**
 * Champion select, reduced to what a draft needs: champions, lanes and bans. Everything about the people in it is left out,
 * and so are picks that are only hovered.
 */
export function parseLobby(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (!d?.myTeam?.length || d.isSpectating || d.benchEnabled) return null;
  const LANE = { top: 'top', jungle: 'jungle', middle: 'middle', bottom: 'bottom', utility: 'support' },
    lane = p => LANE[(p.assignedPosition || '').toLowerCase()] || '',
    acts = (d.actions || []).flat(),
    done = p => {
      const mine = acts.filter(a => a.type === 'pick' && a.actorCellId === p.cellId);
      return p.championId > 0 && (!mine.length || mine.some(a => a.completed));
    },
    me = d.myTeam.find(p => p.cellId === d.localPlayerCellId);
  return {
    id: String(d.gameId || ''),
    lane: me ? lane(me) : '',
    mine: me && done(me) ? me.championId : 0,
    allies: d.myTeam.filter(p => p !== me && done(p)).map(p => ({ id: p.championId, lane: lane(p) })),
    enemies: (d.theirTeam || []).filter(done).map(p => p.championId),
    bans: [...new Set(acts.filter(a => a.type === 'ban' && a.completed && a.championId > 0).map(a => a.championId))],
  };
}
export const lobby = async () => parseLobby(await native.lobby());

/** One of your own games, from the last thing the game said before it closed. Null for practice and games against bots. */
export function playedGame(text, at) {
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  const A = d?.activePlayer,
    P = d?.allPlayers || [],
    name = A?.riotIdGameName || (A?.riotId || '').split('#')[0],
    tag = A?.riotIdTagLine || (A?.riotId || '').split('#')[1],
    p =
      name &&
      P.find(
        x => (x.riotIdGameName || (x.riotId || '').split('#')[0]) === name && (x.riotIdTagLine || (x.riotId || '').split('#')[1]) === tag,
      ),
    mode = d?.gameData?.gameMode || '',
    time = d?.gameData?.gameTime || 0;
  if (!p || time < 60 || /PRACTICE|TUTORIAL/.test(mode) || P.some(x => x.isBot)) return null;
  const result = (d.events?.Events || []).findLast(e => e.EventName === 'GameEnd')?.Result,
    s = p.scores || {},
    spell = x => /SummonerSpell_(\w+?)_DisplayName/.exec(x?.rawDisplayName || '')?.[1] || '';
  return {
    name,
    tag,
    champ: (p.rawChampionName || '').split('_').pop() || p.championName,
    mode,
    time: Math.round(time),
    start: Math.round(at - time * 1000),
    end: at,
    result: result === 'Win' ? 'WIN' : result === 'Lose' ? 'LOSE' : '',
    k: s.kills || 0,
    d: s.deaths || 0,
    a: s.assists || 0,
    cs: s.creepScore || 0,
    team: P.filter(x => x.team === p.team).reduce((a, x) => a + (x.scores?.kills || 0), 0),
    items: (p.items || []).sort((a, b) => a.slot - b.slot).map(x => x.itemID),
    spells: [spell(p.summonerSpells?.summonerSpellOne), spell(p.summonerSpells?.summonerSpellTwo)],
    runes: [p.runes?.keystone?.id || 0, p.runes?.secondaryRuneTree?.id || 0],
  };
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
// Riot's markup to plain lines. Names and colored words keep a mark: \u0001, \u0003, \u0004 or \u0005 opens one and \u0002 closes it
const lines = t =>
  (t || '')
    .replace(/<(passive|active|attention)>/g, '\u0001')
    .replace(/<(physicalDamage|scaleAD)>/g, '\u0003')
    .replace(/<(magicDamage|scaleAP|scaleMana)>/g, '\u0004')
    .replace(/<(healing|scaleHealth|shield)>/g, '\u0005')
    .replace(/<\/(passive|active|attention|physicalDamage|scaleAD|magicDamage|scaleAP|scaleMana|healing|scaleHealth|shield)>/g, '\u0002')
    .replace(/<(br|li)[^>]*>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map(x => x.replace(/\s+/g, ' ').trim())
    .filter(x => x && x !== '\u0001\u0002');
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
    // Price, stat lines, effects and parts, for the box that opens over an item
    info: Object.fromEntries(
      Object.entries(i.data).map(([k, x]) => {
        const [, stats = '', rest = ''] = x.description.match(/<stats>([\s\S]*?)<\/stats>([\s\S]*)/) || [, '', x.description];
        return [k, { g: x.gold?.total || 0, s: lines(stats), d: lines(rest), f: (x.from || []).map(Number) }];
      }),
    ),
    runes: r.map(t => ({
      id: t.id,
      n: t.name,
      i: t.icon,
      slots: t.slots.map(z => z.runes.map(x => ({ id: x.id, n: x.name, i: x.icon, d: lines(x.shortDesc).join(' ') }))),
    })),
    spells: Object.fromEntries(
      Object.values(s.data).map(x => [x.key, { n: x.name, i: x.id, d: lines(x.description).join(' '), c: x.cooldown?.[0] }]),
    ),
  };
}
