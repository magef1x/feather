// Everything Feather reads from the outside: Lolalytics, OP.GG, the running game and Riot's Data Dragon.
import fs from 'node:fs/promises';
import https from 'node:https';

const { version: VERSION } = JSON.parse(await fs.readFile(new URL('./package.json', import.meta.url), 'utf8'));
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
export const get = async (url, opt) => {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`);
  return r;
};
const politeGet = async (url, opt) => {
  const wait = Math.max(0, next - Date.now());
  next = Date.now() + wait + GAP;
  if (wait) await new Promise(r => setTimeout(r, wait));
  return (await get(url, opt)).text();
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

export async function tierlist(q) {
  const o = await page('tierlist/', q);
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
  const r = await fetch('https://mcp-api.op.gg/mcp', {
    method: 'POST',
    signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: { ...args, desired_output_fields: fields, client_app: 'Feather/' + VERSION } },
    }),
  });
  if (!r.ok) throw new Error('op.gg ' + r.status);
  const j = JSON.parse((await r.text()).replace(/^(event:.*\n)?data: /, ''));
  const text = j.result?.content?.[0]?.text;
  if (j.error || j.result?.isError || !text)
    throw new Error(
      /not found/i.test(j.error?.message || text || '') ? 'Player not found' : 'OP.GG could not answer. Try again in a moment',
    );
  return parseReply(text).data;
}
const STATS =
  'stats.{kill,death,assist,champion_level,minion_kill,neutral_minion_kill,op_score,op_score_rank,result,total_damage_dealt_to_champions,largest_multi_kill}';
export async function player(region, game_name, tag_line, light) {
  const who = { region, game_name, tag_line },
    S = 'data.summoner.',
    G = 'data.game_history[].';
  const [p, m] = await Promise.all([
    opgg('lol_get_summoner_profile', who, [
      S + '{game_name,tagline,level,profile_image_url,updated_at}',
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

// ---------- live game ----------
// Riot's Live Client Data API: the running game serves it on this computer only, read-only and without a login.
// Players who hide their name stay hidden; Feather shows only what the game itself reports.
export async function live() {
  const d = await new Promise(ok => {
    const req = https.get(
      {
        host: '127.0.0.1',
        port: 2999,
        path: '/liveclientdata/allgamedata',
        timeout: 3000,
        rejectUnauthorized: false /* Riot's self-signed certificate, loopback only */,
      },
      r => {
        let b = '';
        r.setEncoding('utf8');
        r.on('data', x => (b += x)).on('end', () => {
          try {
            ok(r.statusCode === 200 ? JSON.parse(b) : null);
          } catch {
            ok(null);
          }
        });
      },
    );
    req.on('timeout', () => req.destroy()).on('error', () => ok(null));
  });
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

// ---------- Riot Data Dragon: names and image paths ----------
export async function meta(lang) {
  const dd = 'https://ddragon.leagueoflegends.com';
  const v = (await (await get(dd + '/api/versions.json')).json())[0];
  const j = async f => (await get(`${dd}/cdn/${v}/data/${lang}/${f}.json`)).json();
  const [c, i, r, s] = await Promise.all(['champion', 'item', 'runesReforged', 'summoner'].map(j));
  const fix = { MonkeyKing: 'wukong' };
  return {
    v,
    champs: Object.fromEntries(Object.values(c.data).map(x => [x.key, { n: x.name, i: x.id, s: fix[x.id] || x.id.toLowerCase() }])),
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
