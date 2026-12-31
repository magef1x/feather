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
// Shown next to the scores wherever teams draft
const teamWarning = () =>
  `<span class="warn">${X('These numbers say little about games between organized teams. Use them to compare matchups, not to predict who wins.', 'Bu sayılar organize takım maçları için çok az şey söyler. Eşleşmeleri karşılaştırmak için kullan, kazananı tahmin etmek için değil.')}</span>`;
const proCount = (P, l, id) => P?.lane[l].get(id) || 0;
/**
 * Whether teams really pick a champion there. This only decides the order of a list and never adds to a score: over 5,044
 * professional games, how often a champion was picked before said nothing about who won.
 */
const inProPlay = (P, l, id) => !P || proCount(P, l, id) > 0;
