// Feather: a lightweight League of Legends draft helper. No dependencies, Node 18+: node server.mjs
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(DIR, 'cache');
const PORT = Number(process.env.PORT) || 5123;
const HOUR = 3600e3;
const TTL = 3 * HOUR;   // how long stats stay cached
const GAP = 250;        // minimum spacing between requests to the site (ms)
await fs.mkdir(CACHE, { recursive: true });

const LANES = ['top', 'jungle', 'middle', 'bottom', 'support'];
const TIERS = ['all','iron','bronze','silver','gold','gold_plus','platinum','platinum_plus','emerald','emerald_plus','diamond','diamond_plus','master','master_plus','grandmaster','grandmaster_plus','challenger'];
const REGIONS = ['all','tr','euw','eune','na','kr','br','jp','lan','las','oce','ru','vn','tw','sg','me'];

// ---------- cache ----------
const mem = new Map(), inflight = new Map();
async function cached(key, ttl, load) {
  const file = path.join(CACHE, createHash('sha1').update(key).digest('hex') + '.json');
  let hit = mem.get(key);
  if (!hit) { try { hit = JSON.parse(await fs.readFile(file, 'utf8')); } catch {} }
  if (hit && Date.now() - hit.at < ttl) { mem.set(key, hit); return { ...hit }; }
  if (!inflight.has(key)) inflight.set(key, (async () => {
    const fresh = { at: Date.now(), data: await load() };
    mem.set(key, fresh);
    if (mem.size > 150) mem.delete(mem.keys().next().value);
    await fs.writeFile(file, JSON.stringify(fresh)).catch(() => {});
    return fresh;
  })().finally(() => inflight.delete(key)));
  try { return { ...(await inflight.get(key)) }; }
  catch (e) { if (hit) return { ...hit, stale: true }; throw e; }
}

// ---------- lolalytics ----------
let next = 0;
const get = async (url, opt) => {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status} `);
  return r;
};
const politeGet = async (url, opt) => {
  const wait = Math.max(0, next - Date.now());
  next = Date.now() + wait + GAP;
  if (wait) await new Promise(r => setTimeout(r, wait));
  return (await get(url, opt)).text();
};

// The site embeds its data as Qwik JSON: objects point to each other with base-36 indexes.
function decode(html) {
  const m = html.match(/<script type="qwik\/json">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('No data found on the page. Lolalytics may have changed its layout');
  const { objs } = JSON.parse(m[1]), seen = new Map();
  const ref = k => {
    const i = parseInt(k, 36);
    if (seen.has(i)) return seen.get(i);
    const v = objs[i];
    if (Array.isArray(v)) { const a = []; seen.set(i, a); for (const x of v) a.push(ref(x)); return a; }
    if (v && typeof v === 'object') { const o = {}; seen.set(i, o); for (const q in v) o[q] = ref(v[q]); return o; }
    const s = typeof v === 'string' && v.charCodeAt(0) < 32 ? undefined : v;
    seen.set(i, s); return s;
  };
  return objs.flatMap((v, i) => v && typeof v === 'object' && !Array.isArray(v) ? [ref(i.toString(36))] : []);
}
const page = async (p, q) => decode(await politeGet(`https://lolalytics.com/lol/${p}?${new URLSearchParams(q)}`));

async function tierlist(q) {
  const o = await page('tierlist/', q);
  const nav = o.find(v => v.navStats)?.navStats;
  const rows = o.filter(v => v.row && v.cid && 'wr' in v.row).map(({ cid, row: r }) => ({
    id: cid, rank: r.rank, tier: r.tier, lane: r.lane, share: r.pctLane, wr: r.wr, d: r.avgWrDelta, pr: r.pr, br: r.br, n: r.games }));
  if (!rows.length) throw new Error('No data for these filters');
  return { avg: nav?.avgWr, games: nav?.analysed, rows };
}

async function champion(slug, vs, q) {
  const o = await page(vs ? `${slug}/vs/${vs}/build/` : `${slug}/build/`, q);
  const b = o.find(v => v.header?.n && v.analysed);
  if (!b?.header?.n) throw new Error(vs ? 'Lolalytics has too few games for this matchup' : 'Not enough games for these filters');
  const cut = (a, k) => (a || []).slice(0, k);
  const enemy = {};
  for (const l of LANES) enemy[l] = (b.enemy?.[l] || []).filter(r => r[5] >= 30);
  return {
    header: b.header, lanes: b.nav?.lanes, summary: b.summary, runes: b.runes?.stats, enemy,
    boots: cut(b.boots, 6), start: cut(b.startSet, 5), spells: cut(b.spells, 5), order: cut(b.skillOrder, 3),
    items: [1, 2, 3, 4, 5].map(i => cut(b['item' + i], 25)),
    graph: b.graph && { dates: b.graph.dates, wr: b.graph.wr },
    time: b.sidebar?.time && { n: b.sidebar.time.time, w: b.sidebar.time.timeWin },
  };
}

// Synergy: how a champion does with teammates in every lane
async function team(slug, q) {
  const j = JSON.parse(await politeGet('https://a1.lolalytics.com/mega/?' + new URLSearchParams({ ep: 'build-team', v: 1, queue: 'ranked', region: 'all', ...q, c: slug })));
  if (!j.team) throw new Error('No synergy data');
  return { team: Object.fromEntries(LANES.map(l => [l, (j.team[l] || []).filter(x => x[5] >= 30)])) };
}

// ---------- Riot Data Dragon: names and image paths ----------
async function meta(lang) {
  const dd = 'https://ddragon.leagueoflegends.com';
  const v = (await (await get(dd + '/api/versions.json')).json())[0];
  const j = async f => (await get(`${dd}/cdn/${v}/data/${lang}/${f}.json`)).json();
  const [c, i, r, s] = await Promise.all(['champion', 'item', 'runesReforged', 'summoner'].map(j));
  const fix = { MonkeyKing: 'wukong' };
  return {
    v,
    champs: Object.fromEntries(Object.values(c.data).map(x => [x.key, { n: x.name, i: x.id, s: fix[x.id] || x.id.toLowerCase() }])),
    items: Object.fromEntries(Object.entries(i.data).map(([k, x]) => [k, x.name])),
    runes: r.map(t => ({ id: t.id, n: t.name, i: t.icon, slots: t.slots.map(z => z.runes.map(x => ({ id: x.id, n: x.name, i: x.icon }))) })),
    spells: Object.fromEntries(Object.values(s.data).map(x => [x.key, { n: x.name, i: x.id }])),
  };
}

// ---------- server ----------
const pick = (v, list, def) => list.includes(v) ? v : def;
async function api(u) {
  const p = u.searchParams, parts = u.pathname.split('/').slice(2);
  if (parts[0] === 'meta') {
    const lang = pick(p.get('lang'), ['tr_TR', 'en_US'], 'en_US');
    return cached('meta4:' + lang, 12 * HOUR, () => meta(lang));
  }
  const q = { tier: pick(p.get('tier'), TIERS, 'emerald_plus') };
  const region = pick(p.get('region'), REGIONS, 'all');
  if (region !== 'all') q.region = region; // region=all makes matchup pages return 404
  const patch = p.get('patch') || '';
  if (/^(\d{1,2}\.\d{1,2}|7|14|30)$/.test(patch)) q.patch = patch;
  const lane = pick(p.get('lane'), LANES, '');
  if (lane) q.lane = lane;
  const ttl = p.get('fresh') ? 60e3 : TTL;
  if (parts[0] === 'tierlist') return cached('t1:' + JSON.stringify(q), ttl, () => tierlist(q));
  if (parts[0] === 'champion') {
    const [, slug, vs] = parts;
    if (vs && lane) q.vslane = lane;
    const ok = /^[a-z]{2,20}$/;
    if (!ok.test(slug) || (vs && !ok.test(vs))) throw new Error('Invalid champion');
    return cached(`c1:${slug}:${vs || ''}:` + JSON.stringify(q), ttl, () => champion(slug, vs, q));
  }
  if (parts[0] === 'team') {
    if (!/^[a-z]{2,20}$/.test(parts[1]) || !q.lane || !q.patch) throw new Error('Invalid request');
    return cached(`s1:${parts[1]}:` + JSON.stringify(q), ttl, () => team(parts[1], q));
  }
  throw new Error('Not found');
}

http.createServer(async (req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store' }); res.end(body); };
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return send(403, 'text/plain', 'Forbidden');
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname.startsWith('/api/')) {
    try { send(200, 'application/json', JSON.stringify(await api(u))); }
    catch (e) { send(502, 'application/json', JSON.stringify({ error: e.name === 'TimeoutError' || e.message === 'fetch failed' ? 'Could not reach Lolalytics or Riot' : e.message })); }
  } else if (u.pathname === '/icon.svg') send(200, 'image/svg+xml', await fs.readFile(path.join(DIR, 'icon.svg')));
  else if (u.pathname === '/') send(200, 'text/html', await fs.readFile(path.join(DIR, 'index.html')));
  else send(404, 'text/plain', 'Not found');
}).on('error', e => {
  if (e.code === 'EADDRINUSE') { console.log('Already running: http://localhost:' + PORT); open(); setTimeout(() => process.exit(), 1500); }
  else throw e;
}).listen(PORT, '127.0.0.1', () => { console.log(`Running at http://localhost:${PORT}\nClose this window to stop it.`); open(); });

function open() {
  if (process.env.NO_OPEN) return;
  const url = 'http://localhost:' + PORT;
  // On Windows use an Edge app window (no tabs), or the default browser if Edge is missing.
  if (process.platform === 'win32') exec(`start "" msedge --app=${url} --window-size=1240,900`, e => e && exec(`start "" "${url}"`));
  else exec(`${process.platform === 'darwin' ? 'open' : 'xdg-open'} ${url}`, () => {});
}
