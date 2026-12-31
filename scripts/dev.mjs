// Development server: opens the same app in a browser, with Node standing in for the native side.
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const PORT = Number(process.env.PORT) || 5123;
const { version } = JSON.parse(await fs.readFile(new URL('package.json', ROOT), 'utf8'));
const { csp } = JSON.parse(await fs.readFile(new URL('src-tauri/tauri.conf.json', ROOT), 'utf8')).app.security;
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png' };
const HOSTS = [
  'lolalytics.com',
  'a1.lolalytics.com',
  'mcp-api.op.gg',
  'op.gg',
  'olymps.gg',
  'ddragon.leagueoflegends.com',
  'lol.fandom.com',
  'wiki.leagueoflegends.com',
];

// The same as watch_games in main.rs
let watching = false,
  last = null,
  missed = 0;
const ended = [];
async function watchGames() {
  const text = watching ? await native.live() : null;
  if (!watching) last = null;
  else if (text) {
    last = { text, at: Date.now() };
    missed = 0;
  } else if (last && ++missed >= 2) {
    ended.push(last);
    last = null;
  }
  setTimeout(watchGames, last ? 3000 : 10000).unref();
}

export const native = {
  // The file named in LOBBY stands in for the League client
  lobby: () => (process.env.LOBBY ? fs.readFile(process.env.LOBBY, 'utf8').catch(() => null) : null),
  watch: on => {
    watching = !!on;
    return null;
  },
  played: () => ended.splice(0),
  version: () => version,
  async http({ url, body, key }) {
    const u = new URL(url),
      riot = /^[a-z]+\d?\.api\.riotgames\.com$/.test(u.hostname);
    if (u.protocol !== 'https:' || u.port || !!key !== riot || !(riot || HOSTS.includes(u.hostname))) throw 'This address is not allowed';
    const opt = key
      ? { headers: { 'x-riot-token': key }, redirect: 'manual' }
      : body && {
          method: 'POST',
          body,
          headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        };
    const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(20000) }).catch(() => {
      throw 'offline';
    });
    return { status: r.status, text: await r.text() };
  },
  // Riot's certificate is self-signed; this address never leaves the computer
  live: () =>
    new Promise(ok => {
      const opt = { host: '127.0.0.1', port: 2999, path: '/liveclientdata/allgamedata', timeout: 3000, rejectUnauthorized: false };
      const req = https.get(opt, r => {
        let b = '';
        r.setEncoding('utf8').on('data', d => (b += d));
        r.on('end', () => ok(r.statusCode === 200 ? b : null));
      });
      req.on('timeout', () => req.destroy()).on('error', () => ok(null));
    }),
};

const server = http.createServer(async (req, res) => {
  const send = (code, type, body) => {
    res.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': csp });
    res.end(body);
  };
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return send(403, 'text/plain', 'Forbidden');
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path.startsWith('/native/')) {
    // The custom header keeps other websites from using this server
    const run = Object.hasOwn(native, path.slice(8)) && native[path.slice(8)];
    if (!run || req.method !== 'POST' || req.headers['x-feather'] !== '1')
      return send(400, 'application/json', '{"error":"Invalid request"}');
    let body = '';
    for await (const d of req) body += d;
    try {
      send(200, 'application/json', JSON.stringify({ ok: await run(JSON.parse(body || 'null')) }));
    } catch (e) {
      send(200, 'application/json', JSON.stringify({ error: String(e?.message ?? e) }));
    }
    return;
  }
  const file = path === '/' ? 'index.html' : path.slice(1);
  const data =
    /^((flags|ranks|leagues)\/)?[\w-]+\.(html|css|js|svg|png)$/.test(file) &&
    (await fs.readFile(new URL('app/' + file, ROOT)).catch(() => null));
  data ? send(200, TYPES[file.split('.').pop()], data) : send(404, 'text/plain', 'Not found');
});
if (!process.env.NO_SERVER) watchGames();
if (!process.env.NO_SERVER) server.listen(PORT, '127.0.0.1', () => console.log(`Running at http://localhost:${PORT}`));
