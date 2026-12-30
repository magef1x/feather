// Boots and later items for one draft, weighing every enemy together.
// G is the champion's data against everyone; each of vs is the same champion against one enemy.
// Item rows are [id, win rate, pick rate, games, average minute].
const MIX_GAMES = 300; // an enemy with fewer games than this is left out
const NOT_ADVICE = new Set([1001, 9999, 1082, 3041]); // bare boots, no boots, and Dark Seal and Mejai's, which only show who was already winning

// Only one item of each group can be owned at a time
const ONE_OF = [
  [3033, 3036, 6694], // Mortal Reminder, Lord Dominik's Regards, Serylda's Grudge
  [3135, 3137], // Void Staff, Cryptbloom
  [3053, 3156, 6673], // Sterak's Gage, Maw of Malmortius, Immortal Shieldbow
  [3074, 3748, 6698], // Ravenous Hydra, Titanic Hydra, Profane Hydra
];
/** The first few items that can be built together with what is already there */
function fitting(ids, core, k = 3) {
  const out = [];
  for (const id of ids) {
    if (out.length == k) break;
    const have = [...core, ...out],
      group = ONE_OF.find(g => g.includes(id));
    if (!have.includes(id) && !NOT_ADVICE.has(id) && !group?.some(x => have.includes(x))) out.push(id);
  }
  return out;
}

/** Per item: games, share of all games in these lists, and win rate against the average of the same slot */
function itemStats(lists) {
  const m = new Map();
  let all = 0;
  for (const L of lists) {
    const rows = (L || []).filter(x => !NOT_ADVICE.has(+x[0]) && x[3] > 0),
      n = rows.reduce((a, x) => a + x[3], 0),
      avg = rows.reduce((a, x) => a + x[1] * x[3], 0) / (n || 1);
    all += n;
    for (const x of rows) {
      const s = m.get(+x[0]) || { n: 0, w: 0 };
      s.n += x[3];
      s.w += (x[1] - avg) * x[3];
      m.set(+x[0], s);
    }
  }
  for (const s of m.values()) {
    s.share = s.n / all;
    s.wr = s.w / s.n;
  }
  return { m, all };
}
/**
 * Orders items for this set of enemies. Popular: how much more or less often the item is bought against each enemy,
 * multiplied together. Best win rate: how much better or worse it does against each, added up. Small samples count less.
 */
function rankItems(g, foes, win) {
  return [...g.m]
    .filter(([, s]) => s.share >= (win ? 0.04 : 0.02))
    .map(([id, s]) => {
      let v = win ? s.wr : Math.log(s.share);
      for (const f of foes) {
        const x = f.m.get(id) || { n: 0, wr: 0 };
        v += win ? ((x.wr - s.wr) * x.n) / (x.n + 2500) : Math.log((x.n + 200 * s.share) / (f.all + 200) / s.share);
      }
      return { id, v };
    })
    .sort((a, b) => b.v - a.v)
    .map(x => x.id);
}
function mixBuild(G, vs, win) {
  const foes = vs.filter(D => D?.header?.n >= MIX_GAMES);
  if (!foes.length) return null;
  const rank = pick =>
    rankItems(
      itemStats(pick(G)),
      foes.map(D => itemStats(pick(D))),
      win,
    );
  return { n: foes.length, boots: rank(D => [D.boots])[0], later: rank(D => D.items.slice(2)) };
}
