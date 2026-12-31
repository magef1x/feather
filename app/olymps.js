// Olymps, for the rank and the games OP.GG does not have yet. Used with permission from the Olymps team:
// public player pages only, each player at most once every five minutes, with credit and a link.
const REGIONS = ['euw', 'eune', 'na'];
const EVERY = 5 * 60e3;
const STORE = 'featherOlymps';

let http = null;
export const useHttp = f => (http = f);

// When each player was last asked for. Survives a restart, so the limit does too. The answers stay in memory only.
const kept = new Map();
let times = null;
function asked() {
  if (!times)
    try {
      times = JSON.parse(localStorage[STORE] || '{}');
    } catch {
      times = {};
    }
  for (const k in times) if (Date.now() - times[k] >= EVERY) delete times[k];
  return times;
}
function mark(k) {
  asked()[k] = Date.now();
  try {
    localStorage[STORE] = JSON.stringify(times);
  } catch {}
}

const text = t =>
  t
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
/** Rank and games of a player page, newest game first. The page has no times and no items */
export function parse(html) {
  const t = text(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '')),
    r = t.match(/\b(IRON|BRONZE|SILVER|GOLD|PLATINUM|EMERALD|DIAMOND|MASTER|GRANDMASTER|CHALLENGER) (I|II|III|IV) · ([\d.,]+) LP\b/),
    n = r && t.slice(r.index, r.index + 200).match(/(\d+) ?W (\d+) ?L\b/),
    games = html
      .split('data-partie="true"')
      .slice(1)
      .map(row => {
        const x = text(row),
          m = x.match(/\b(Victory|Defeat) (\d+) ?\/ ?(\d+) ?\/ ?(\d+) · (\d+) CS · (\d+) min/),
          champ = row.match(/champion(?:%2F|\/)(\w+)\.png/)?.[1];
        return m && champ ? { champ, win: m[1] === 'Victory', kill: +m[2], death: +m[3], assist: +m[4], cs: +m[5], min: +m[6] } : null;
      });
  return {
    rank: n
      ? {
          tier: r[1],
          division: { I: 1, II: 2, III: 3, IV: 4 }[r[2]],
          lp: Number(r[3].replace(/\D/g, '')),
          win: +n[1],
          lose: +n[2],
        }
      : null,
    // One row that could not be read would put the others in the wrong place
    games: games.every(Boolean) ? games : [],
  };
}
/** What Olymps knows about a player, or null. Never asks for the same player twice in five minutes */
export function look(region, name, tag) {
  region = region.toLowerCase();
  if (!REGIONS.includes(region)) return Promise.resolve(null);
  const k = `${region}:${name}#${tag}`.toLowerCase();
  if (asked()[k]) return kept.get(k) || Promise.resolve(null);
  mark(k);
  const p = http(`https://olymps.gg/summoner/${region}/${encodeURIComponent(name + '-' + tag)}`, null)
    .then(r => (r.status === 200 ? { ...parse(r.text), at: Date.now() } : null))
    .catch(() => null);
  kept.delete(k);
  kept.set(k, p);
  if (kept.size > 30) kept.delete(kept.keys().next().value);
  return p;
}

const stats = g => g.participants?.[0]?.stats || {};
const same = (a, g) => {
  const s = stats(g);
  return (
    a.kill === s.kill &&
    a.death === s.death &&
    a.assist === s.assist &&
    a.cs === (s.minion_kill || 0) + (s.neutral_minion_kill || 0) &&
    Math.abs(a.min * 60 - g.game_length_second) <= 60
  );
};
/**
 * Adds the games OP.GG lacks. Both lists run from new to old, so games both sites know show where the others belong.
 * Without such a game nothing is added. A missing game has no time of its own: it is placed at the earliest moment it can have ended.
 */
export function addGames(games, more) {
  const G = [...games].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    out = [];
  let from = 0,
    waiting = [];
  for (const m of more) {
    const i = G.findIndex((g, k) => k >= from && same(m, g));
    if (i < 0) {
      waiting.push(m);
      continue;
    }
    out.push(...G.slice(from, i));
    let t = +new Date(G[i].created_at);
    const placed = waiting.reverse().map(w => {
      t += w.min * 60e3;
      return {
        id: `olymps${t}`,
        part: true,
        created_at: new Date(t).toISOString(),
        game_length_second: w.min * 60,
        game_type: 'RIFT',
        teams: [],
        participants: [
          {
            champ: w.champ,
            stats: { kill: w.kill, death: w.death, assist: w.assist, minion_kill: w.cs, result: w.win ? 'WIN' : 'LOSE' },
          },
        ],
      };
    });
    // Something both lists disagree on lies in between, so neither order can be trusted there
    if (i === from) out.push(...placed.reverse());
    out.push(G[i]);
    from = i + 1;
    waiting = [];
  }
  return [...out, ...G.slice(from)];
}
/** Takes the rank when Olymps has counted more games than OP.GG */
export function addTo(base, o) {
  if (!o) return base;
  const out = { ...base, olymps: true, games: addGames(base.games || [], o.games) },
    solo = (base.league_stats || []).find(x => /SOLO/.test(x.game_type)),
    r = o.rank;
  // OP.GG's own LP can be newer than its count of games, so a fresh one stays
  if (!r || o.at - new Date(base.updated_at || 0) < 10 * 60e3 || r.win + r.lose <= (solo?.win || 0) + (solo?.lose || 0)) return out;
  const old = solo?.tier_info,
    // The same LP after more games was most likely not looked up again. It says nothing about now
    moved = !old?.tier || old.tier !== r.tier || old.division !== r.division || old.lp !== r.lp,
    tier_info = moved ? { tier: r.tier, division: r.division, lp: r.lp } : old,
    entry = { ...(solo || { game_type: 'SOLORANKED' }), win: r.win, lose: r.lose, tier_info };
  out.league_stats = [entry, ...(base.league_stats || []).filter(x => x !== solo)];
  if (moved) {
    out.updated_at = new Date(o.at).toISOString();
    out.lp_histories = [...(base.lp_histories || []), { created_at: out.updated_at, tier_info }];
  }
  return out;
}
