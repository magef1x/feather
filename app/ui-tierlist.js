// Tier list page
async function tierView(my) {
  const r = await api('tierlist', { lane: S.lane });
  if (my != seq) return;
  const top = r.data.rows.find(x => x.rank == 1);
  if (top) ambc(top.id);
  const G = {};
  r.data.rows
    .filter(x => x.share >= 5)
    .sort((a, b) => a.rank - b.rank)
    .forEach(x => (G[(TN[x.tier] || '?')[0] + (x.tier == 1 ? '+' : '')] ??= []).push(x));
  app.innerHTML =
    Object.entries(G)
      .map(
        ([k, L]) =>
          `<div class="tier" style="--c:${TC[k[0]] || TC.D}"><h2>${k}</h2><div class="rest">${L.map(x => `<a class="mini" href="${link(x.id, S.lane)}" title="${esc(nm(x.id))}\n${X('Picked', 'Seçilme')} ${pc(x.pr)}, ${X('banned', X('ban rate', 'ban'))} ${pc(x.br)}, ${kn(x.n)} ${X('games', X('games', 'maç'))}">${face(x.id, 56)}<span>${esc(nm(x.id))}</span>${f(x.wr)}</a>`).join('')}</div></div>`,
      )
      .join('') + sorry(r);
}
