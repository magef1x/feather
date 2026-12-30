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
const MODE_NAME = { aram: 'ARAM', mayhem: 'ARAM: Mayhem', arena: 'Arena' };
const modeTabs = (id, mode) =>
  `<div class="tabs"><a href="${link(id)}" class="${mode ? '' : 'on'}">Summoner's Rift</a>${Object.entries(MODE_NAME)
    .map(([k, t]) => `<a href="#/${k}/${M.champs[id].s}" class="${k == mode ? 'on' : ''}">${t}</a>`)
    .join('')}</div>`;
const modeHead = (id, mode, badges, nums) =>
  `<div class="hero"><div class="art">${art(id, 'splash')}</div><div class="row wrap" style="align-items:end"><div><h1>${esc(nm(id))}</h1><p style="margin-top:10px">${badges}</p></div><div class="nums">${nums
    .map(([a, b]) => `<div><b>${a}</b><span class="m">${b}</span></div>`)
    .join('')}</div></div></div>
 <div class="row wrap" style="gap:10px">${modeTabs(id, mode)}${mode == 'aram' ? tabs(MODE, S.mode, 'mode') : ''}</div>`;
const lolHead = (id, mode, H) =>
  modeHead(id, mode, `${badge(H.tier)} ${MODE_NAME[mode]}, ${H.rank}/${H.rankTotal}`, [
    [pc(H.wr), X('win rate', 'kazanma')],
    [pc(H.pr), X('pick rate', 'seçilme')],
    [kn(H.n), X('games', 'maç')],
  ]);
const games = n => `${kn(n)} ${X('games', 'maç')}`;
const box = (t, b, c = '') => (b ? `<div class="panel bx ${c}"><h2>${t}</h2>${b}</div>` : '');
// Rows of [id or ids joined with _, win rate, pick rate, games]
const picks = (L, draw, wr = true) =>
  `<div class="pk">${L.map(x => `<figure data-more="${X('Picked', 'Seçilme')} ${pc(x[2])}, ${games(x[3])}">${draw(x[0])}${wr ? `<b class="${cl(x[1] - 50)}">${pc(x[1])}</b>` : ''}</figure>`).join('')}</div>`;
const several = (ids, s, of = item) => `<span class="ic">${ids.map(x => of(x, s)).join('')}</span>`;
const skillText = k => `<p class="sk">${k.first.join(' › ')}</p><p class="m so">${k.order.join(' ')}</p>`;
const byCount = L => L.map(x => `<figure data-more="${games(x.n)}">${x.ids ? several(x.ids, 42) : priced(x.id, 46)}</figure>`).join('');

// ---------- augments ----------
const AT = ['S+', 'S', 'A', 'B', 'C', 'D'];
const augCell = (a, big) => {
  augTips.set(String(a.id), a);
  return `<div class="ag r-${a.rarity}" data-tip="a:${a.id}"><img src="${esc(a.icon)}" width="${big ? 46 : 38}" height="${big ? 46 : 38}" alt="" loading="lazy"><span><b>${esc(a.name)}</b>${a.tier == null ? '' : `<i style="color:${TC[AT[a.tier]?.[0]] || TC.D}">${AT[a.tier] || 'D'}</i>`}${a.pick == null ? '' : `<small>${pc(a.pick)}, ${games(a.n)}</small>`}</span></div>`;
};
const augTop = L =>
  `<div class="ag3">${['silver', 'gold', 'prismatic']
    .map(
      r =>
        `<div class="panel bx"><h2 class="r-${r}">${RAR()[r]}</h2>${L.filter(a => a.rarity == r)
          .slice(0, 6)
          .map(a => augCell(a, true))
          .join('')}</div>`,
    )
    .join('')}</div>`;
// The full list, with rarity tabs and a filter box
let augAll = [];
const augList = () => {
  const q = norm($('#aq')?.value || ''),
    L = augAll.filter(a => (S.ar == 'all' || a.rarity == S.ar) && (!q || norm(a.name).includes(q) || norm(a.desc).includes(q)));
  $('#al').innerHTML = L.length
    ? AT.map((t, i) => {
        const T = L.filter(a => Math.min(5, a.tier ?? 0) == i);
        return T.length
          ? `<div class="tier sm" style="--c:${TC[t[0]]}"><h2>${t}</h2><div class="agl">${T.map(a => augCell(a)).join('')}</div></div>`
          : '';
      }).join('')
    : `<p class="m">${X('No augment matches.', 'Uyan güçlendirme yok.')}</p>`;
};
const augPanel = L => {
  augAll = L;
  return `<div class="row wrap" style="margin:18px 0 10px"><h2>${X('All augments', 'Tüm güçlendirmeler')}</h2><div class="end row wrap">${tabs({ all: X('All', 'Hepsi'), ...RAR() }, S.ar, 'ar')}<div class="find sb aqb"><input id="aq" autocomplete="off" spellcheck="false" placeholder="${X('Filter augments', 'Güçlendirme ara')}" aria-label="${X('Filter augments', 'Güçlendirme ara')}"></div></div></div><div id="al"></div>`;
};
app.addEventListener('input', e => e.target.id == 'aq' && augList());
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b?.dataset.ar) {
    S.ar = b.dataset.ar;
    save();
    b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x == b));
    augList();
  } else if (b?.dataset.mh) {
    S.mh = b.dataset.mh;
    save();
    render();
  }
});

async function mayhemView(my) {
  const r = await ask('mayhem', { lang: S.lang });
  if (my != seq) return;
  const { champs, augs } = r.data,
    top = [...champs].sort((a, b) => a.rank - b.rank);
  ambc(top[0].id);
  const head = `<div style="margin-bottom:12px">${tabs({ champs: X('Champions', 'Şampiyonlar'), augs: X('Augments', 'Güçlendirmeler') }, S.mh, 'mh')}</div>`,
    note = `<p class="note">${X('Data: OP.GG, only ARAM: Mayhem games.', 'Veri: OP.GG, sadece ARAM: Mayhem maçları.')}</p>${sorry(r)}`;
  if (S.mh == 'augs') {
    app.innerHTML = head + augPanel(augs) + note;
    return augList();
  }
  app.innerHTML =
    head +
    AT.map((t, i) => {
      const L = top.filter(c => c.tier == i && M.champs[c.id]);
      return L.length
        ? `<div class="tier" style="--c:${TC[t[0]]}"><h2>${t}</h2><div class="rest">${L.map(c => `<a class="mini" href="#/mayhem/${M.champs[c.id].s}">${face(c.id, 56)}<span>${esc(nm(c.id))}</span></a>`).join('')}</div></div>`
        : '';
    }).join('') +
    note;
}
const champId = slug => {
  if (!bySlug[slug]) throw Error(X('No such champion', 'Böyle bir şampiyon yok'));
  return bySlug[slug];
};
// OP.GG writes a few champions differently from Lolalytics
const opSlug = id => (M.champs[id].i == 'MonkeyKing' ? 'monkeyking' : M.champs[id].i.toLowerCase());
async function mayhemBuildView(my, slug) {
  const id = champId(slug),
    r = await ask('mayhem/' + opSlug(id), { lang: S.lang });
  if (my != seq) return;
  const D = r.data,
    me = D.champ.find(c => c.id == id),
    key = Object.fromEntries(Object.entries(M.spells).map(([k, x]) => [x.i, k])),
    sp = D.spells.map(x => key[x]).filter(Boolean),
    [boots = [], items = []] = D.items.single,
    known = L => L.filter(x => (x.ids || [x.id]).every(i => M.items[i])),
    sets = known(D.items.sets).filter(x => x.n >= 20);
  ambc(id);
  document.title = nm(id) + ' – Feather';
  app.innerHTML = `${modeHead(id, 'mayhem', `${me ? badge(AT[me.tier] || 'D') : ''} ARAM: Mayhem${me ? `, ${me.rank}/${D.champ.length}` : ''}`, [])}
 ${augTop(D.augs)}
 <div class="g3">${box(X('Items', 'Eşyalar'), `<div class="pk">${byCount(known(items).slice(0, 12))}</div>`, 'w2')}${box(X('Boots', 'Ayakkabı'), `<div class="pk">${byCount(known(boots).slice(0, 4))}</div>`)}
 ${sets.length ? box(X('Core builds', 'Ana buildler'), `<div class="pk">${byCount(sets.slice(0, 5))}</div>`, 'w3') : ''}
 ${box(X('Start', 'Başlangıç'), `<div class="pk">${byCount(known(D.items.start).slice(0, 3))}</div>`)}${box(X('Spells', 'Büyüler'), several(sp.slice(0, 6), 42, spell))}${D.skills.first.length ? box(X('Skill order', 'Yetenek sırası'), skillText(D.skills)) : ''}</div>
 ${augPanel(D.augs)}<p class="note">${X('Data: OP.GG, only ARAM: Mayhem games. Items are sorted by how often they are bought; hover one for its price, stats and number of games.', 'Veri: OP.GG, sadece ARAM: Mayhem maçları. Eşyalar alınma sıklığına göre dizili. Fiyat, stat ve maç sayısı için üzerine gel.')}</p>${sorry(r)}`;
  augList();
}

async function modeBuildView(my, mode, slug) {
  const id = champId(slug),
    more = mode == 'arena' ? ask('arenamore/' + opSlug(id), { lang: S.lang }).catch(() => null) : null,
    r = await ask(`modebuild/${mode}/${slug}`),
    D = r.data;
  if (my != seq) return;
  ambc(id);
  document.title = nm(id) + ' – Feather';
  if (mode == 'arena') {
    // Riot does not allow win rates for Arena items or augments, so these only show what is picked most
    const figs = (L, n, min = 30) =>
      L.filter(x => M.items[x[0]] && x[3] >= min)
        .sort((a, b) => b[3] - a[3])
        .slice(0, n)
        .map(x => `<figure data-more="${games(x[3])}">${item(x[0], 46)}<small>${pc(x[2])}</small></figure>`)
        .join('');
    app.innerHTML = `${lolHead(id, mode, D.header)}<div id="aa">${loader()}</div>
 <div class="g3">${box(X('Prismatic items', 'Prizmatik eşyalar'), `<div class="pk">${figs(D.prismatic, 14)}</div>`, 'w3')}${box(
   X('Items', 'Eşyalar'),
   `<div class="pk">${figs(
     D.items.filter(x => !D.prismatic.some(y => y[0] == x[0])),
     18,
     200,
   )}</div>`,
   'w3',
 )}<div id="as" class="w3 g3" hidden></div>
 ${box(X('Best partners', 'En iyi ortaklar'), `<div class="rest" style="margin:0">${D.team.map(x => `<a class="mini" href="#/arena/${M.champs[x[0]]?.s}" title="${esc(nm(x[0]))}\n${games(x[5])}">${face(x[0], 56)}${f(x[1])}</a>`).join('')}</div>`, 'w3')}</div>
 <p class="note">${X('Percentages show how often each is picked. Data: Lolalytics and OP.GG.', 'Yüzdeler ne sıklıkla seçildiğini gösterir. Veri: Lolalytics ve OP.GG.')}</p>${sorry(r)}`;
    const m = (await more)?.data;
    if (my != seq) return;
    $('#aa').innerHTML = m?.augs.length ? augTop(m.augs) : '';
    if (m) {
      const known = L => L.filter(x => (x.ids || [x.id]).every(i => M.items[i])),
        boots = m.items.single.find(L => L.some(x => /^22(3006|3020|3111|3047|3009|3158)$/.test(x.id))) || [];
      $('#as').hidden = false;
      $('#as').innerHTML =
        box(X('Core builds', 'Ana buildler'), `<div class="pk">${byCount(known(m.items.sets).slice(0, 5))}</div>`, 'w3') +
        box(
          X('Boots', 'Ayakkabı'),
          `<div class="pk">${known(boots)
            .slice(0, 5)
            .map(x => `<figure data-more="${games(x.n)}">${item(x.id, 46)}<small>${pc(x.pick)}</small></figure>`)
            .join('')}</div>`,
        ) +
        (m.skills.first.length ? box(X('Skill order', 'Yetenek sırası'), skillText(m.skills), 'w2') : '');
    }
    return;
  }
  const B = D.summary[S.mode] || D.summary.pick,
    I = B.items,
    ids = x =>
      String(x)
        .split('_')
        .map(Number)
        .filter(i => M.items[i]),
    ok = L => (L || []).filter(x => ids(x[0]).length && x[3] >= 50);
  app.innerHTML = `${lolHead(id, mode, D.header)}
 <div class="body">${runeTree(B.runes.set)}<div class="col"><div><p class="lab">${X('Core items', 'Ana eşyalar')}</p><div class="ic path">${coreOf(
   I,
 )
   .map(x => priced(x, 54))
   .join(
     '<i>›</i>',
   )}</div></div><div><p class="lab">${X('Skill order', 'Yetenek sırası')}</p><p class="sk">${esc([...(B.skillpriority?.id || '')].join(' › '))} <span class="m so">${esc(letters(B))}</span></p></div></div></div>
 <div class="g3">${box(
   X('Spells', 'Büyüler'),
   picks(D.spells.slice(0, 4), x => several(String(x).split('_'), 36, spell)),
 )}${box(
   X('Start', 'Başlangıç'),
   picks(ok(D.start).slice(0, 3), x => several(ids(x), 36)),
 )}${box(
   X('Boots', 'Ayakkabı'),
   picks(ok(D.boots).slice(0, 4), x => priced(x, 42)),
 )}
 ${D.items
   .map((L, i) =>
     box(
       X('Item ' + (i + 1), i + 1 + '. eşya'),
       picks(ok(L).slice(0, 5), x => item(x, 42)),
       i < 3 ? '' : 'h',
     ),
   )
   .join('')}</div>
 <p class="note">${X('Data: Lolalytics, normal ARAM only. ARAM: Mayhem has its own page.', 'Veri: Lolalytics, sadece normal ARAM. ARAM: Mayhem’in kendi sayfası var.')}</p>${sorry(r)}`;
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
