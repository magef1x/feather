// Feather: a lightweight League of Legends draft helper. No dependencies, Node 18+: node server.mjs
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { exec, spawn } from 'node:child_process';
import { LANES, TIERS, REGIONS, tierlist, champion, team, player, game, live, meta } from './sources.mjs';
import { VERSION, checkUpdate, applyUpdate } from './update.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(DIR, 'cache');
const PORT = Number(process.env.PORT) || 5123;
const HOUR = 3600e3;
const TTL = 3 * HOUR; // how long stats stay cached

// The only files the browser can ask for
const STATIC = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
  '/ui-core.js': ['ui-core.js', 'text/javascript'],
  '/ui-draft.js': ['ui-draft.js', 'text/javascript'],
  '/ui-tierlist.js': ['ui-tierlist.js', 'text/javascript'],
  '/ui-players.js': ['ui-players.js', 'text/javascript'],
  '/ui-live.js': ['ui-live.js', 'text/javascript'],
  '/ui-settings.js': ['ui-settings.js', 'text/javascript'],
  '/ui-champion.js': ['ui-champion.js', 'text/javascript'],
  '/ui-main.js': ['ui-main.js', 'text/javascript'],
};
// Pages may run only Feather's own scripts, talk only to Feather, and load images only from Riot's CDN
const HEADERS = {
  'cache-control': 'no-store',
  'content-security-policy':
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://ddragon.leagueoflegends.com; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

await fs.mkdir(CACHE, { recursive: true });
// Drop cache files nobody has used for a week
for (const f of await fs.readdir(CACHE)) {
  const file = path.join(CACHE, f),
    st = await fs.stat(file).catch(() => null);
  if (f.endsWith('.json') && st && Date.now() - st.mtimeMs > 7 * 24 * HOUR) await fs.rm(file, { force: true });
}

// ---------- cache ----------
const mem = new Map(),
  inflight = new Map();
async function cached(key, ttl, load, disk = true) {
  const file = path.join(CACHE, createHash('sha1').update(key).digest('hex') + '.json');
  let hit = mem.get(key);
  if (!hit && disk) {
    try {
      hit = JSON.parse(await fs.readFile(file, 'utf8'));
    } catch {}
  }
  if (hit && Date.now() - hit.at < ttl) {
    mem.set(key, hit);
    return { ...hit };
  }
  if (!inflight.has(key))
    inflight.set(
      key,
      (async () => {
        const fresh = { at: Date.now(), data: await load() };
        mem.set(key, fresh);
        if (mem.size > 60) mem.delete(mem.keys().next().value);
        if (disk) await fs.writeFile(file, JSON.stringify(fresh)).catch(() => {});
        return fresh;
      })().finally(() => inflight.delete(key)),
    );
  try {
    return { ...(await inflight.get(key)) };
  } catch (e) {
    if (hit) return { ...hit, stale: true };
    throw e;
  }
}

// Start the new version in the same window; this process only waits for it.
function restart() {
  server.close(() =>
    spawn(process.execPath, [path.join(DIR, 'server.mjs')], { stdio: 'inherit', env: { ...process.env, NO_OPEN: '1' } }).on('exit', code =>
      process.exit(code ?? 0),
    ),
  );
  server.closeAllConnections?.();
}
async function clearCache() {
  mem.clear();
  for (const f of await fs.readdir(CACHE)) if (f.endsWith('.json')) await fs.rm(path.join(CACHE, f), { force: true });
  return {};
}

// ---------- server ---------- server ----------
const pick = (v, list, def) => (list.includes(v) ? v : def);
async function api(u, req) {
  const p = u.searchParams,
    parts = u.pathname.split('/').slice(2);
  if (parts[0] === 'player' || parts[0] === 'game') {
    const region = pick((p.get('region') || '').toLowerCase(), REGIONS.slice(1), 'euw').toUpperCase(),
      g = k => (p.get(k) || '').trim().slice(0, 60);
    // Kept in memory only: other people's profiles are never written to disk
    if (parts[0] === 'game') return cached(`g:${region}:${g('id')}`, 24 * HOUR, () => game(region, g('id'), g('at')), false);
    if (!g('name') || !g('tag')) throw new Error('Player not found');
    return cached(
      `p${p.get('light') ? 'l' : ''}:${region}:${g('name')}#${g('tag')}`.toLowerCase(),
      p.get('fresh') ? 30e3 : HOUR / 6,
      () => player(region, g('name'), g('tag'), p.get('light')),
      false,
    );
  }
  if (parts[0] === 'live') return { data: await live() };
  if (parts[0] === 'version') return { data: { version: VERSION } };
  if (parts[0] === 'update' && req.method === 'GET') return { data: await checkUpdate(p.get('fresh')) };
  if (parts[0] === 'update' || parts[0] === 'clear') {
    // The custom header keeps other websites from triggering these
    if (req.method !== 'POST' || req.headers['x-feather'] !== '1') throw new Error('Invalid request');
    return { data: parts[0] === 'clear' ? await clearCache() : await applyUpdate(), restart: parts[0] === 'update' };
  }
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

const server = http
  .createServer(async (req, res) => {
    const send = (code, type, body) => {
      res.writeHead(code, { ...HEADERS, 'content-type': type + '; charset=utf-8' });
      res.end(body);
    };
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return send(403, 'text/plain', 'Forbidden');
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname.startsWith('/api/')) {
      try {
        const out = await api(u, req);
        if (out.restart) res.on('finish', () => setTimeout(restart, 200));
        send(200, 'application/json', JSON.stringify(out));
      } catch (e) {
        send(
          502,
          'application/json',
          JSON.stringify({
            error:
              e.name === 'TimeoutError' || e.message === 'fetch failed'
                ? u.pathname === '/api/update'
                  ? 'Could not reach GitHub'
                  : /player|game/.test(u.pathname)
                    ? 'Could not reach OP.GG'
                    : 'Could not reach Lolalytics or Riot'
                : e.message,
          }),
        );
      }
    } else if (STATIC[u.pathname]) send(200, STATIC[u.pathname][1], await fs.readFile(path.join(DIR, STATIC[u.pathname][0])));
    else send(404, 'text/plain', 'Not found');
  })
  .on('error', e => {
    if (e.code === 'EADDRINUSE') {
      console.log('Already running: http://localhost:' + PORT);
      open();
      setTimeout(() => process.exit(), 1500);
    } else throw e;
  })
  .listen(PORT, '127.0.0.1', () => {
    console.log(`Running at http://localhost:${PORT}\nClose this window to stop it.`);
    open();
  });

function open() {
  if (process.env.NO_OPEN) return;
  const url = 'http://localhost:' + PORT;
  // On Windows use an Edge app window (no tabs), or the default browser if Edge is missing.
  if (process.platform === 'win32') exec(`start "" msedge --app=${url} --window-size=1240,900`, e => e && exec(`start "" "${url}"`));
  else exec(`${process.platform === 'darwin' ? 'open' : 'xdg-open'} ${url}`, () => {});
}
