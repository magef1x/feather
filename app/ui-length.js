// How a pick or a team does in short, medium and long games
const SPANS = [
  [1, 2, 3],
  [4, 5],
  [6, 7],
]; // Lolalytics counts 7 game lengths: under 15, 15-20, ... 35-40, 40+ minutes
const spanNames = () => [
  X('Before 25 min', '25 dakikadan önce'),
  X('25 to 35 min', '25–35 dakika'),
  X('After 35 min', '35 dakikadan sonra'),
];

/** Win rate in short, medium and long games, compared with the champion's own average. Null without enough games. */
function byLength(time) {
  if (!time?.n) return null;
  const sum = (o, K) => K.reduce((a, k) => a + (o[k] || 0), 0),
    N = sum(time.n, [1, 2, 3, 4, 5, 6, 7]);
  if (N < 1000) return null;
  const all = sum(time.w, [1, 2, 3, 4, 5, 6, 7]) / N;
  return SPANS.map(K => {
    const n = sum(time.n, K);
    return n ? ((sum(time.w, K) / n - all) * 100 * n) / (n + 500) : 0;
  });
}
const teamLength = L => {
  const T = L.map(byLength).filter(Boolean);
  return T.length ? SPANS.map((_, i) => T.reduce((a, t) => a + t[i], 0) / T.length) : null;
};
/** One word for a team or a champion: when it is at its best */
const peakTime = t => {
  if (!t) return '';
  const d = t[2] - t[0];
  return d > 1.5
    ? X('Stronger in long games', 'Uzun maçta güçlü')
    : d < -1.5
      ? X('Stronger in short games', 'Kısa maçta güçlü')
      : X('Even at any game length', 'Her sürede dengeli');
};
/** The row under the build in a draft: my side against the enemies */
function lengthRow(mine, foes, id) {
  const a = teamLength(mine);
  if (!a) return '';
  const b = teamLength(foes),
    e = a.map((v, i) => v - (b ? b[i] : 0)),
    who = mine.length > 1 ? X('Your team', 'Takımın') : nm(id),
    text = !b
      ? peakTime(a)
      : e[2] - e[0] > 1.5
        ? X('Long games favor you', 'Uzun maç senin lehine')
        : e[2] - e[0] < -1.5
          ? X('Short games favor you', 'Kısa maç senin lehine')
          : X('Game length favors nobody', 'Maç süresi kimsenin lehine değil');
  return `<div class="len"><b>${text}</b>${e
    .map(
      (v, i) =>
        `<span title="${esc(who)} ${sg(a[i])}${b ? `, ${X('enemies', 'rakipler')} ${sg(b[i])}` : ''}"><small>${spanNames()[i]}</small><b class="${cl(v)}">${sg(v)}</b></span>`,
    )
    .join('')}</div>`;
}
