// Turns page requests into cached data. Runs in the page; only `native` can reach the network.
import {
  LANES,
  TIERS,
  REGIONS,
  useNative,
  tierlist,
  champion,
  team,
  player,
  game,
  live,
  playedGame,
  lobby,
  meta,
  skin,
  esports,
  wiki,
  modeBuild,
  mayhem,
  mayhemBuild,
  arenaMore,
  tft,
  ladder,
} from './sources.js';
import * as riot from './riot.js';

const HOUR = 3600e3;
const TTL = 3 * HOUR; // how long stats stay cached
const WEEK = 7 * 24 * HOUR;

// ---------- saved data (IndexedDB) ----------
const open = globalThis.indexedDB
  ? new Promise(ok => {
      const r = indexedDB.open('feather', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('cache');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    })
  : Promise.resolve(null);
const store = async (mode, fn) => {
  const db = await open;
  if (!db) return;
  return new Promise(ok => {
    const r = fn(db.transaction('cache', mode).objectStore('cache'));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(undefined);
  });
};

const mem = new Map(),
  inflight = new Map();
// Only the latest answers stay in memory; the rest are read from disk when needed again
function remember(key, v) {
  mem.delete(key);
  mem.set(key, v);
  if (mem.size > 60) mem.delete(mem.keys().next().value);
}
export async function cached(key, ttl, load, keep = true) {
  const hit = mem.get(key) ?? (keep ? await store('readonly', s => s.get(key)) : undefined);
  if (hit && Date.now() - hit.at < ttl) {
    remember(key, hit);
    return hit;
  }
  if (!inflight.has(key))
    inflight.set(
      key,
      (async () => {
        const fresh = { at: Date.now(), data: await load() };
        remember(key, fresh);
        if (keep) store('readwrite', s => s.put(fresh, key));
        return fresh;
      })().finally(() => inflight.delete(key)),
    );
  try {
    return await inflight.get(key);
  } catch (e) {
    if (hit) return { ...hit, stale: true };
    throw e;
  }
}
async function clear() {
  mem.clear();
  await store('readwrite', s => s.clear());
}
// Drop saved data nobody has refreshed for a week
async function prune() {
  const db = await open;
  if (!db) return;
  const cursor = db.transaction('cache', 'readwrite').objectStore('cache').openCursor();
  cursor.onsuccess = () => {
    const c = cursor.result;
    if (!c) return;
    if (Date.now() - c.value.at > WEEK) c.delete();
    c.continue();
  };
}

// ---------- requests ----------
const pick = (v, list, def) => (list.includes(v) ? v : def);
async function route(path, p) {
  const [what, slug, vs] = path.split('/');
  if (what === 'player' || what === 'game') {
    const region = pick((p.region || '').toLowerCase(), REGIONS.slice(1), 'euw').toUpperCase(),
      g = k =>
        String(p[k] || '')
          .trim()
          .slice(0, 60);
    // Kept in memory only: other people's profiles are never saved
    if (what === 'game') return cached(`g:${region}:${g('id')}`, 24 * HOUR, () => game(region, g('id'), g('at')), false);
    if (!g('name') || !g('tag')) throw new Error('Player not found');
    const key = `p${p.light ? 'l' : ''}:${region}:${g('name')}#${g('tag')}`.toLowerCase();
    // With a Riot key an answer is worth asking for again after two minutes
    return cached(
      key,
      p.fresh ? 30e3 : riot.hasKey() && !p.light ? 12e4 : HOUR / 6,
      () => player(region, g('name'), g('tag'), p.light),
      false,
    );
  }
  if (what === 'ladder' && REGIONS.slice(1).includes(slug) && /^([1-9]|10)$/.test(vs))
    return cached(`ladder:${slug}:${vs}`, HOUR / 4, () => ladder(slug, +vs), false);
  if (what === 'esports') return cached('esports', HOUR / 2, esports);
  const lang = pick(p.lang, ['tr_TR', 'en_US'], 'en_US');
  if (what === 'mode' && ['aram', 'arena'].includes(slug)) return cached('mode:' + slug, TTL, () => tierlist({}, slug));
  if (what === 'modebuild' && ['aram', 'arena'].includes(slug) && /^[a-z]{2,20}$/.test(vs))
    return cached(`mode:${slug}:${vs}`, TTL, () => modeBuild(slug, vs));
  if (what === 'mayhem' && !slug) return cached('mayhem:' + lang, TTL, () => mayhem(lang));
  if (what === 'mayhem' && /^[a-z]{2,20}$/.test(slug)) return cached(`mayhem:${slug}:${lang}`, TTL, () => mayhemBuild(slug, lang));
  if (what === 'arenamore' && /^[a-z]{2,20}$/.test(slug)) return cached(`arena:${slug}:${lang}`, TTL, () => arenaMore(slug, lang));
  if (what === 'tft') return cached('tft:' + lang, TTL, () => tft(lang));
  if (what === 'patch' && /^\d\d\.\d\d$/.test(slug)) return cached('patch:' + slug, 6 * HOUR, () => wiki('V' + slug));
  if (what === 'history' && /^[\w'. &]{2,30}$/.test(slug)) return cached('history:' + slug, 24 * HOUR, () => wiki(slug + '/Patch history'));
  if (what === 'lobby') return { data: await lobby() };
  if (what === 'riottest') return { data: await riot.test() };
  if (what === 'live') return { data: await live() };
  if (what === 'played') return { data: (await native.played()).map(x => playedGame(x.text, x.at)).filter(Boolean) };
  if (what === 'update') return { data: await native.checkUpdate() };
  if (what === 'install') return { data: await native.installUpdate() };
  if (what === 'clear') return { data: await clear() };
  if (what === 'skin' && /^[\d.]{3,12}$/.test(slug) && /^[A-Za-z]{2,20}$/.test(vs || ''))
    return cached(`skin:${slug}:${vs}`, WEEK, () => skin(slug, vs));
  if (what === 'meta') return cached('meta3:' + lang, 12 * HOUR, () => meta(lang));
  const q = { tier: pick(p.tier, TIERS, 'emerald_plus') };
  const region = pick(p.region, REGIONS, 'all');
  if (region !== 'all') q.region = region; // region=all makes matchup pages return 404
  if (/^(\d{1,2}\.\d{1,2}|7|14|30)$/.test(p.patch || '')) q.patch = p.patch;
  const lane = pick(p.lane, LANES, '');
  if (lane) q.lane = lane;
  if (what === 'tierlist') return cached('tier:' + JSON.stringify(q), TTL, () => tierlist(q));
  const name = /^[a-z]{2,20}$/;
  if (!name.test(slug) || (vs && !name.test(vs))) throw new Error('Invalid champion');
  if (what === 'champion') {
    // The lane the other champion plays, the same lane unless asked otherwise
    if (vs && lane) q.vslane = pick(p.vslane, LANES, lane);
    // Lolalytics has matchup pages for all regions together only. With a region they are 404
    if (vs) delete q.region;
    return cached(`champ:${slug}:${vs || ''}:` + JSON.stringify(q), TTL, () => champion(slug, vs, q));
  }
  if (what === 'team' && q.lane && q.patch) return cached(`team:${slug}:` + JSON.stringify(q), TTL, () => team(slug, q));
  throw new Error('Not found');
}

let native;
export function connect(n) {
  native = n;
  useNative(n);
  prune().catch(() => {});
  return {
    version: n.version,
    onTop: on => n.onTop(!!on),
    hotkey: key => n.hotkey(key),
    trayText: (open, quit) => n.trayText(open, quit),
    zoom: scale => n.zoom(scale),
    watch: on => n.watch(!!on),
    /** Riot API key, kept apart from the other settings. Profiles are asked for again after a change */
    riotKey(k) {
      riot.setKey(k);
      for (const id of mem.keys()) if (id.startsWith('p:')) mem.delete(id);
    },
    hasRiotKey: riot.hasKey,
    async ask(path, params = {}) {
      try {
        return await route(path, params);
      } catch (e) {
        // native calls reject with plain strings
        const m = typeof e === 'string' ? e : e.message;
        if (m !== 'offline') throw new Error(m);
        const source = {
          player: 'OP.GG',
          game: 'OP.GG',
          tft: 'OP.GG',
          ladder: 'OP.GG',
          mayhem: 'OP.GG',
          arenamore: 'OP.GG',
          esports: 'Leaguepedia',
          patch: 'the LoL Wiki',
          history: 'the LoL Wiki',
        }[path.split('/')[0]];
        throw new Error('Could not reach ' + (source ?? 'Lolalytics or Riot'));
      }
    },
  };
}
