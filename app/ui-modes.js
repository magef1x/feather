// ARAM, Arena and Teamfight Tactics pages
async function modeView(my, mode) {
  const r = await ask('mode/' + mode);
  if (my != seq) return;
  const top = r.data.rows.find(x => x.rank == 1);
  if (top) ambc(top.id);
  const G = {};
  [...r.data.rows].sort((a, b) => a.rank - b.rank).forEach(x => (G[(TN[x.tier] || '?')[0] + (x.tier == 1 ? '+' : '')] ??= []).push(x));
  app.innerHTML =
    Object.entries(G)
      .map(
        ([k, L]) =>
          `<div class="tier" style="--c:${TC[k[0]] || TC.D}"><h2>${k}</h2><div class="rest">${L.map(x => `<a class="mini" href="#/${mode}/${M.champs[x.id]?.s}" title="${esc(nm(x.id))}\n${kn(x.n)} ${X('games', 'maç')}">${face(x.id, 56)}<span>${esc(nm(x.id))}</span>${f(x.wr)}</a>`).join('')}</div></div>`,
      )
      .join('') +
    `<p class="note">${mode == 'arena' ? X('Win rate counts finishing in the top half.', 'Kazanma oranı, ilk yarıda bitirmeyi sayar.') + ' ' : ''}${X('Data: Lolalytics.', 'Veri: Lolalytics.')}</p>` +
    sorry(r);
}
const modeHead = (id, mode, H) =>
  `<div class="hero"><div class="art">${art(id, 'splash')}</div><div class="row wrap" style="align-items:end"><div><h1>${esc(nm(id))}</h1><p style="margin-top:10px">${badge(H.tier)} ${mode == 'aram' ? 'ARAM' : 'Arena'}, ${H.rank}/${H.rankTotal}</p></div><div class="nums">${[
    [pc(H.wr), X('win rate', 'kazanma')],
    [pc(H.pr), X('pick rate', 'seçilme')],
    [kn(H.n), X('games', 'maç')],
  ]
    .map(([a, b]) => `<div><b>${a}</b><span class="m">${b}</span></div>`)
    .join('')}</div></div></div>`;
// Riot does not allow win rates for Arena items or augments, so these only show what is bought most
const figs = (L, n, min = 30) =>
  L.filter(x => M.items[x[0]] && x[3] >= min)
    .sort((a, b) => b[3] - a[3])
    .slice(0, n)
    .map(x => `<figure title="${esc(M.items[x[0]])}, ${kn(x[3])} ${X('games', 'maç')}">${item(x[0], 48)}</figure>`)
    .join('');
async function modeBuildView(my, mode, slug) {
  const id = bySlug[slug];
  if (!id) throw Error(X('No such champion', 'Böyle bir şampiyon yok'));
  const D = (await ask(`modebuild/${mode}/${slug}`)).data;
  if (my != seq) return;
  ambc(id);
  document.title = nm(id) + ' – Feather';
  if (mode == 'arena') {
    app.innerHTML = `${modeHead(id, mode, D.header)}
 <section><h2>${X('Prismatic items', 'Prizmatik eşyalar')}</h2><div class="it" style="margin-top:16px">${figs(D.prismatic, 14)}</div></section>
 <section><h2>${X('Items', 'Eşyalar')}</h2><div class="it" style="margin-top:16px">${figs(D.items, 16, 200)}</div></section>
 <section><h2>${X('Best partners', 'En iyi ortaklar')}</h2><div class="rest">${D.team.map(x => `<a class="mini" href="#/arena/${M.champs[x[0]]?.s}" title="${esc(nm(x[0]))}\n${kn(x[5])} ${X('games', 'maç')}">${face(x[0], 56)}${f(x[1])}</a>`).join('')}</div></section>
 <p class="note">${X('Items are sorted by how often they are bought.', 'Eşyalar alınma sıklığına göre dizili.')}</p>`;
    return;
  }
  const B = D.summary[S.mode] || D.summary.pick,
    I = B.items,
    g = (t, b) => (b ? `<div><p class="lab">${t}</p><div class="ic">${b}</div></div>` : ''),
    one = x => `<figure>${item(x.id, 42)}${f(x.wr)}</figure>`;
  app.innerHTML = `${modeHead(id, mode, D.header)}${tabs(MODE, S.mode, 'mode')}
 <div class="body">${runeTree(B.runes.set)}<div class="col"><div class="it">${g(X('Spells', 'Büyüler'), B.sums.ids.map(spell).join(''))}${g(X('Start', 'Başlangıç'), I.start.set.map(x => item(x, 38)).join(''))}${g(
   X('Core items', 'Ana eşyalar'),
   coreOf(I)
     .map(x => item(x, 52))
     .join(''),
 )}</div>
 <div class="it">${[4, 5, 6].map(n => g(X('Item ' + n, n + '. eşya'), (I['item' + n] || []).map(one).join(''))).join('')}</div>${g(X('Skill order', 'Yetenek sırası'), `<span style="font-size:20px">${esc([...(B.skillpriority?.id || '')].join(' › '))}</span>`)}</div></div>
 <section><h2>${X('ARAM: Mayhem augments', 'ARAM: Mayhem güçlendirmeleri')}</h2><div id="au">${loader()}</div></section>`;
  try {
    const A = (await ask('augments/' + id, { lang: S.lang })).data;
    if (my != seq) return;
    $('#au').innerHTML = A.length
      ? `<div class="aug">${A.map(x => `<div title="${esc(x.desc)}"><b>${esc(x.name)}</b></div>`).join('')}</div><p class="note">${X('Best first, by OP.GG performance on this champion. Hover one to read what it does.', 'OP.GG’de bu şampiyondaki performansa göre, en iyisi başta. Ne yaptığını görmek için üzerine gel.')}</p>`
      : `<p class="m" style="margin-top:12px">${X('No augment data for this champion.', 'Bu şampiyon için güçlendirme verisi yok.')}</p>`;
  } catch (e) {
    if (my == seq) $('#au').innerHTML = `<p class="m">${esc(e.message)}</p>`;
  }
}
const COST = ['', '#9aa3b0', '#4fb27a', '#4d8fe0', '#b661d6', '#e5b454'];
async function tftView(my) {
  const r = await ask('tft', { lang: S.lang });
  if (my != seq) return;
  const img = (k, f, s, n) => im(`${dd()}${k}/${f}`, n, s);
  app.innerHTML = `${r.data
    .map(
      d =>
        `<div class="deck" style="--c:${TC[d.tier[0]] || TC.D}"><b>${esc(d.tier == 'OP' ? 'S+' : d.tier)}</b><h3>${esc(d.name)}<small>${d.traits.map(t => `${t.n} ${esc(t.name)}`).join(', ')}</small></h3><div class="un">${d.units
          .map(
            u =>
              `<figure style="--c:${COST[u.cost] || COST[1]}">${img('tft-champion', u.img, 56, u.name + (u.star > 2 ? ' ★★★' : ''))}<div>${u.items.map(i => img('tft-item', i.img, 18, i.name)).join('')}</div></figure>`,
          )
          .join(
            '',
          )}</div><div class="nums"><div><b>${f(d.place, 2)}</b><span class="m">${X('avg place', 'ort. sıra')}</span></div><div><b>${pc(d.top4, 0)}</b><span class="m">top 4</span></div><div><b>${pc(d.win, 0)}</b><span class="m">${X('wins', 'birinci')}</span></div></div></div>`,
    )
    .join('')}<p class="note">${X('Data: OP.GG, last three days, Platinum and above.', 'Veri: OP.GG, son üç gün, Platinum ve üstü.')}</p>`;
}
