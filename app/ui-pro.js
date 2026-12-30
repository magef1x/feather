// What professional teams really pick, from the recent games on the Esports page
let proData = null;
/** { n: games, lane: { top: Map of champion to picks, ... } }, or null when it could not be loaded */
async function proPicks() {
  if (proData) return proData;
  const r = await ask('esports').catch(() => null);
  if (!r) return null;
  const lane = Object.fromEntries(LS.map(l => [l, new Map()]));
  let n = 0;
  for (const g of r.data.flatMap(m => m.games)) {
    if (g.ap.length != 5 || g.bp.length != 5) continue;
    n++;
    // Picks are listed from top to support
    for (const side of [g.ap, g.bp])
      side.forEach((name, i) => {
        const id = champByName(name),
          m = lane[LS[i]];
        if (id) m.set(id, (m.get(id) || 0) + 1);
      });
  }
  return n >= 30 ? (proData = { n, lane }) : null;
}
const proCount = (P, l, id) => P?.lane[l].get(id) || 0;
/** Points for a pick: up to +3 when one game in ten has it in this lane, -3 when no pro game does */
const proPoints = (P, l, id) => {
  if (!P) return 0;
  const k = proCount(P, l, id);
  return k ? Math.min(3, (k / P.n) * 30) : -3;
};
