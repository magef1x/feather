// Champion page: runes, items, matchups and charts
const MR = [
  [5008, 5005, 5007],
  [5008, 5010, 5001],
  [5011, 5013, 5001],
];

function runeTree(s) {
  const T = (ids, sec) => {
    const t = M.runes.find(t => t.slots.some(z => z.some(r => ids.includes(r.id))));
    return t
      ? t.slots
          .slice(sec ? 1 : 0)
          .map(
            (z, i) =>
              `<div>${z.map(r => tipped(im(CI + r.i, r.n, !sec && !i ? 46 : 34, ids.includes(r.id) ? '' : 'off'), 'r', r.id)).join('')}</div>`,
          )
          .join('')
      : '';
  };
  return `<div class="runes"><div class="tree">${T(s.pri)}</div><div class="tree">${T(s.sec, 1)}<div></div>${MR.map((z, i) => `<div>${z.map(m => im(CI + 'perk-images/StatMods/StatMods' + MOD[m][0] + 'Icon.png', MOD[m][1], 24, s.mod[i] == m ? '' : 'off')).join('')}</div>`).join('')}</div></div>`;
}
const share = (pick, n) => `${pc(pick)}<i>${kn(n)} ${X(n == 1 ? 'game' : 'games', 'maç')}</i>`;
/** Boots and items by the order they were bought in */
const itemPanel = (D, min) =>
  `<section class="stats"><h2>${X('Items', 'Eşyalar')}</h2><p class="note">${X('Win rate, how often it is bought at that point, and games', 'Kazanma oranı, o sırada alınma oranı ve maç sayısı')}</p><div class="opt">${[
    [X('Boots', 'Ayakkabı'), D.boots],
    ...D.items.map((x, i) => [X('Item ' + (i + 1), i + 1 + '. eşya'), x]),
  ]
    .map(
      ([t, a]) =>
        `<div><p class="lab">${t}</p>${
          (a || [])
            .filter(x => M.items[x[0]] && x[3] >= min)
            .slice(0, 6)
            .map(x => `<div>${item(x[0], 34)}<span><b>${pc(x[1])}</b><small>${share(x[2], x[3])}</small></span></div>`)
            .join('') || `<p class="m">${X('Not enough games.', 'Yeterli maç yok.')}</p>`
        }</div>`,
    )
    .join('')}</div></section>`;
/** Every rune of every tree. A rune has one row of numbers as part of the main tree and one as part of the second; here they count together */
function runePanel(D, set, min) {
  if (!D.runes) return '';
  const now = [...set.pri, ...set.sec],
    of = id => {
      const L = (D.runes[id] || []).filter(x => x[2] > 0),
        n = L.reduce((a, x) => a + x[2], 0);
      return { n, pick: L.reduce((a, x) => a + x[0], 0), wr: n ? L.reduce((a, x) => a + x[1] * x[2], 0) / n : 0 };
    },
    cell = (id, pic, on) => {
      const x = of(id),
        few = x.n < min;
      return `<div class="rs ${on ? 'on' : ''} ${few ? 'few' : ''}">${pic}${few ? '' : `<b>${f(x.wr)}</b><small>${pc(x.pick)}<i>${kn(x.n)}</i></small>`}</div>`;
    };
  return `<section class="stats"><h2>${X('Runes', 'Rünler')}</h2><p class="note">${X('Win rate, how often it is taken, and games. The build above is marked', 'Kazanma oranı, alınma oranı ve maç sayısı. Yukarıdaki dizilim işaretli')}</p><div class="rts">${M.runes
    .map(
      t =>
        `<div><p class="lab">${im(CI + t.i, t.n, 18)}${esc(t.n)}</p>${t.slots
          .map(z => `<div>${z.map(x => cell(x.id, tipped(im(CI + x.i, x.n, 30), 'r', x.id), now.includes(x.id))).join('')}</div>`)
          .join('')}</div>`,
    )
    .join('')}<div><p class="lab">${X('Shards', 'Parçalar')}</p>${[
    [5008, 5005, 5007],
    [5010, 5001],
    [5011, 5013],
  ]
    .map(
      z =>
        `<div>${z.map(m => cell(m, im(CI + 'perk-images/StatMods/StatMods' + MOD[m][0] + 'Icon.png', MOD[m][1], 30), set.mod.includes(m))).join('')}</div>`,
    )
    .join('')}</div></div></section>`;
}
/**
 * A chart that names the nearest point under the mouse. P has one [left, top, value, two lines of detail] per point,
 * in percent of the plot
 */
const plot = (cls, label, P, inside, axes) =>
  `<div class="cht ${cls}" role="img" aria-label="${label}"><div class="pl0" data-pts="${esc(JSON.stringify(P))}">${inside}<i class="cur" hidden></i><div class="tip" hidden></div>${axes}</div></div>`;
/** Win rate day by day, with the average as a dashed line */
function dayChart(D, key) {
  const V = D.graph.wr[key].map(Number),
    N = D.graph.n?.[key] || [],
    day = x => new Date(x + 'T12:00').toLocaleDateString(TR ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' }),
    mean = N.length ? V.reduce((a, v, i) => a + v * N[i], 0) / N.reduce((a, n) => a + n, 0) : V.reduce((a, v) => a + v, 0) / V.length,
    lo = Math.floor(Math.min(...V) - 0.3),
    hi = Math.ceil(Math.max(...V) + 0.3),
    step = Math.ceil((hi - lo) / 5),
    x = i => (i / (V.length - 1)) * 100,
    y = v => (1 - (v - lo) / (hi - lo)) * 100,
    path = V.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`).join('L'),
    ticks = [],
    marks = [0, 1, 2, 3].map(k => Math.round((k * (V.length - 1)) / 3));
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  return plot(
    'days',
    `${X('Daily win rate, average', 'Günlük kazanma oranı, ortalama')} ${pc(mean)}`,
    V.map((v, i) => [x(i), y(v), pc(v), day(D.graph.dates[i]), N[i] ? `${kn(N[i])} ${X('games', 'maç')}` : '']),
    `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ticks.map(v => `<path class="gr" d="M0 ${y(v)}H100"/>`).join('')}<path class="fill" d="M0,100L${path}L100,100Z"/><path class="avg" d="M0 ${y(mean)}H100"/><path class="ln1" d="M${path}"/></svg>`,
    `${ticks.map(v => `<em class="ay" style="top:${y(v)}%">${v}%</em>`).join('')}${marks.map((i, k) => `<em class="ax ${k ? (k == 3 ? 'last' : '') : 'first'}" style="left:${x(i)}%">${day(D.graph.dates[i])}</em>`).join('')}`,
  );
}
/** How much better or worse than usual each game length goes: bars up and down from the champion's own average */
function lengthChart(time) {
  const K = ['0–15', '15–20', '20–25', '25–30', '30–35', '35–40', '40+'],
    all = [1, 2, 3, 4, 5, 6, 7],
    n = all.reduce((a, k) => a + (time.n[k] || 0), 0),
    base = (all.reduce((a, k) => a + (time.w[k] || 0), 0) / n) * 100,
    L = all.filter(k => time.n[k] >= 30).map(k => ({ t: K[k - 1], n: time.n[k], wr: (time.w[k] / time.n[k]) * 100 }));
  if (L.length < 3) return '';
  const most = Math.max(1, ...L.map(x => Math.abs(x.wr - base))),
    w = 100 / L.length,
    h = x => (Math.abs(x.wr - base) / most) * 38;
  return plot(
    'mins',
    `${X('Win rate by game length, average', 'Maç süresine göre kazanma oranı, ortalama')} ${pc(base)}`,
    L.map((x, i) => [
      (i + 0.5) * w,
      x.wr >= base ? 50 - h(x) : 50,
      pc(x.wr),
      `${x.t} ${X('minutes', 'dakika')}, ${Math.abs(x.wr - base) < 0.05 ? X('average', 'ortalama') : sg(x.wr - base)}`,
      `${kn(x.n)} ${X('games', 'maç')}`,
    ]),
    `<i class="zero"></i>${L.map((x, i) => {
      const up = x.wr >= base;
      return `<i class="bar1 ${up ? 'up' : 'dn'}" style="left:${(i + 0.5) * w}%;top:${up ? 50 - h(x) : 50}%;height:${h(x)}%"></i><b style="left:${(i + 0.5) * w}%;top:${up ? 50 - h(x) : 50 + h(x)}%" class="${up ? 'up' : 'dn'}">${f(x.wr)}</b>`;
    }).join('')}`,
    L.map((x, i) => `<em class="ax" style="left:${(i + 0.5) * w}%">${x.t}</em>`).join(''),
  );
}
document.addEventListener('pointermove', e => {
  const c = e.target.closest?.('.cht')?.querySelector('.pl0');
  for (const o of document.querySelectorAll('.cht .tip:not([hidden])'))
    if (o.parentNode != c) {
      o.hidden = o.previousElementSibling.hidden = true;
      o.parentNode.querySelector('.bar1.on')?.classList.remove('on');
    }
  if (!c) return;
  const r = c.getBoundingClientRect(),
    P = JSON.parse(c.dataset.pts),
    px = ((e.clientX - r.left) / r.width) * 100,
    k = P.reduce((a, b, i) => (Math.abs(b[0] - px) < Math.abs(P[a][0] - px) ? i : a), 0),
    [x, y, value, when, games] = P[k],
    tip = c.querySelector('.tip'),
    cur = c.querySelector('.cur');
  tip.hidden = cur.hidden = false;
  cur.style.left = x + '%';
  cur.style.setProperty('--y', y + '%');
  tip.innerHTML = `<b>${esc(value)}</b><small>${esc(when)}</small>${games ? `<small>${esc(games)}</small>` : ''}`;
  // Beside the point, on the side with room, so it never covers it
  const left = x > 60;
  tip.style.left = x + '%';
  tip.style.top = Math.min(62, Math.max(0, y - 14)) + '%';
  tip.classList.toggle('left', left);
  c.querySelectorAll('.bar1').forEach((b, i) => b.classList.toggle('on', i == k));
});

/** Every opponent of a champion in a lane, from all regions, since matchup pages have no other */
const matchupRows = (id, lane) =>
  api('champion/' + M.champs[id].s, { lane, region: 'all' }).then(
    r => r.data.enemy[r.data.header.lane],
    () => null,
  );
// Not enough games for a build: say so, and offer the lanes that do have one
async function tooFew(my, id, vid, lane, H) {
  const main = await api('champion/' + M.champs[id].s).catch(() => null);
  // A common matchup that did not load is not a rare one
  const known = vid && !H?.n && (await matchupRows(id, lane || main?.data.header.lane))?.find(x => x[0] == vid)?.[5];
  if (my != seq) return;
  if (known >= 100) {
    app.innerHTML = oops(
      X('This matchup could not be loaded', 'Bu eşleşme yüklenemedi'),
      X(
        `Lolalytics counts ${kn(known)} games of it, but did not send the page. Try again in a moment.`,
        `Lolalytics’te ${kn(known)} maçı var ama sayfa gelmedi. Birazdan tekrar dene.`,
      ),
      `<button class="btn main" data-retry>${X('Try again', 'Yeniden dene')}</button><a class="btn" href="${link(id, lane)}">${X('General build', 'Genel build')}</a>`,
      id,
    );
    return;
  }
  const share = main?.data.lanes || {},
    best = main?.data.header.lane,
    text = H?.n
      ? X(
          `Only ${kn(H.n)} games with these filters, too few for a reliable build.`,
          `Bu filtrelerle sadece ${kn(H.n)} maç var, güvenilir bir build için az.`,
        )
      : X('There are no games with these filters.', 'Bu filtrelerle hiç maç yok.');
  ambc(id);
  document.title = nm(id) + ' – Feather';
  app.innerHTML = oops(
    vid
      ? X(`${nm(id)} rarely meets ${nm(vid)}`, `${nm(id)} ile ${nm(vid)} nadiren karşılaşıyor`)
      : X(`${nm(id)} is rarely played in this lane`, `${nm(id)} bu koridorda nadiren oynanıyor`),
    text,
    vid
      ? `<a class="btn main" href="${link(id, lane)}">${X('General build', 'Genel build')}</a>`
      : LS.filter(l => share[l] >= 3)
          .sort((a, b) => share[b] - share[a])
          .map(
            l => `<a class="btn ${l == best ? 'main' : ''}" href="${link(id, l)}">${LN[l]} <span class="m">${pc(share[l], 0)}</span></a>`,
          )
          .join('') || `<button class="btn main" data-retry>${X('Try again', 'Yeniden dene')}</button>`,
    id,
  );
}
/** Opponents in this lane, the most common first. rows are [id, , , difference, , games] */
const vsOptions = (vid, rows, id) => {
  const list = (rows || []).filter(x => M.champs[x[0]] && x[0] != id).sort((a, b) => b[5] - a[5]);
  if (vid && !list.some(x => x[0] == vid)) list.unshift([vid]);
  // Everyone else is found by typing only
  const rest = Object.keys(M.champs)
    .filter(k => k != id && !list.some(x => x[0] == k))
    .map(k => [+k, , , , , -1]);
  const few = n => (n < 0 ? X('no games', 'maç yok') : n < 100 ? X(`${n} ${n == 1 ? 'game' : 'games'}`, `${n} maç`) : '');
  return `<option value="">${vid ? X('General build', 'Genel build') : X('Choose an opponent', 'Rakip seç')}</option>${[...list, ...rest]
    .map(
      x =>
        `<option value="${x[0]}" data-d="${x[5] < 100 ? '' : (x[3] ?? '')}" data-few="${few(x[5])}" ${x[5] < 0 ? 'data-more' : ''} ${x[0] == vid ? 'selected' : ''}>${esc(nm(x[0]))}</option>`,
    )
    .join('')}`;
};
const vsSelect = (id, vid, lane, rows) =>
  `<span class="vs">${vid ? X('vs', '') + face(vid, 30) : ''}<select data-vs="${id}:${lane}" aria-label="${X('Opponent', 'Rakip')}">${vsOptions(vid, rows, id)}</select>${vid ? X('', ' karşısında') : ''}</span>`;
async function champView(my, slug, vs, lane) {
  const id = bySlug[slug],
    vid = vs && bySlug[vs];
  if (!id || (vs && !vid)) throw Error(X('No such champion', 'Böyle bir şampiyon yok'));
  learnSkins([id], 'splash');
  let r;
  try {
    r = await api('champion/' + slug + (vs ? '/' + vs : ''), { lane });
  } catch (e) {
    if (!/ 404$|few games|enough games|No data for/.test(e.raw)) throw e;
  }
  if (my != seq) return;
  if (!r?.data.summary) return tooFew(my, id, vid, lane, r?.data.header);
  const D = r.data,
    H = D.header,
    L = H.lane;
  // A matchup page only knows its own opponent, so the list comes from the general page. That page also has more games of
  // the matchup, measured the same way as in the draft, so its numbers are the ones shown
  const all = vid ? await matchupRows(id, L) : D.enemy[L],
    row = vid && all?.find(x => x[0] == vid);
  if (my != seq) return;
  curLane = L;
  chrome();
  ambc(id);
  document.title = nm(id) + (vid ? ' vs ' + nm(vid) : '') + ' – Feather';
  const B = D.summary[S.mode] || D.summary.pick,
    I = B.items,
    one = x => `<figure>${item(x.id, 42)}${f(x.wr)}</figure>`,
    g = (t, b) => (b ? `<div><p class="lab">${t}</p><div class="ic">${b}</div></div>` : '');
  const num = (v, t, c = '') => `<div><b class="${c}">${v}</b><span class="m">${t}</span></div>`;
  app.innerHTML = `<div class="hero">${heroArt(id)}<div class="row wrap" style="align-items:end"><div><h1>${esc(nm(id))}</h1><p class="hl">${vid ? '' : H.tier != '?' ? `${badge(H.tier)}<span>${LN[L]}</span>` : `<span>${LN[L]}</span>`}${vsSelect(id, vid, L, all)}${vid ? ` <a class="lnk" href="${link(id, L)}"><u>${X('General build', 'Genel build')}</u></a>` : ''} ${star(id)}</p></div>
 <div class="nums">${
   row
     ? num(pc(row[1]), X('win rate', 'kazanma'), cl(row[1] - H.avgWr)) +
       num(sg(row[3]), X('vs expected', 'beklenene göre'), cl(row[3])) +
       num(kn(row[5]), X('games', 'maç'))
     : num(pc(H.wr), X('win rate', 'kazanma'), cl(H.wr - H.avgWr)) +
       (vid
         ? num(sg(H.delta2), X('vs expected', 'beklenene göre'), cl(H.delta2))
         : num(pc(H.pr), X('pick rate', 'seçilme')) + num(pc(H.br), X('ban rate', 'ban'))) +
       num(kn(H.n), X('games', 'maç'))
 }</div></div></div>
 <div class="row wrap" style="gap:10px">${vid ? '' : modeTabs(id, '')}${tabs(MODE, S.mode, 'mode')}${vid && S.region != 'all' ? `<span class="m">${X('Matchups count games from all regions', 'Eşleşmelerde tüm bölgelerin maçları sayılır')}</span>` : ''}</div>
 <div class="body">${runeTree(B.runes.set)}<div class="col"><div class="it">${g(X('Spells', 'Büyüler'), B.sums.ids.map(x => spell(x)).join(''))}${g(X('Start', 'Başlangıç'), I.start.set.map(x => item(x, 38)).join(''))}${g(
   X('Core items', 'Ana eşyalar'),
   coreOf(I)
     .map(x => priced(x, 52))
     .join(''),
 )}</div>
 <div class="it">${[4, 5, 6].map(n => g(X('Item ' + n, n + '. eşya'), (I['item' + n] || []).map(one).join(''))).join('')}</div><div><p class="lab">${X('Skill order', 'Yetenek sırası')}</p><p style="font-size:20px">${esc([...(B.skillpriority?.id || '')].join(' › '))} <span class="m" style="font-size:15px;margin-left:14px;letter-spacing:.28em">${esc(letters(B))}</span></p></div></div></div>
 ${vid ? '' : `<section><div class="row wrap" style="gap:26px"><h2>${X('Matchups', 'Rakipler')}</h2><div id="ml"></div></div><div id="mu"></div></section>`}
 ${itemPanel(D, vid ? 20 : 100)}
 ${runePanel(D, B.runes.set, vid ? 20 : 100)}
 <section id="gr" hidden></section>
 ${vid ? '' : `<details class="more" id="hd" open><summary>${X('Recent changes', 'Son değişiklikler')}</summary><div id="hist">${loader()}</div></details>`}${sorry(r)}`;
  if (!vid) {
    let ol = L;
    const mu = () => {
      $('#ml').innerHTML = tabs(LN, ol, 'ol');
      const a = (D.enemy[ol] || []).filter(x => x[5] >= Math.max(50, H.n * 0.002)).sort((a, b) => a[3] - b[3]);
      const m = x =>
          `<a class="mini" style="width:66px" href="${ol == L ? link(id, L, x[0]) : link(x[0], ol)}" title="${esc(nm(x[0]))}\n${pc(x[1])} ${X('win rate', 'kazanma')}, ${kn(x[5])} ${X('games', 'maç')}">${face(x[0], 50)}<span class="${cl(x[3])}">${sg(x[3])}</span></a>`,
        k = Math.min(12, a.length >> 1);
      $('#mu').innerHTML =
        a.length > 1
          ? `<div class="half" style="margin-top:20px"><div><p class="lab">${X('Struggles against', 'Zorlandıkları')}</p><div class="rest" style="margin:0">${a.slice(0, k).map(m).join('')}</div></div><div><p class="lab">${X('Does well against', 'Rahat ettikleri')}</p><div class="rest" style="margin:0">${a.slice(-k).reverse().map(m).join('')}</div></div></div>`
          : `<p class="m" style="margin-top:16px">${X('Not enough games.', 'Yeterli maç yok.')}</p>`;
    };
    mu();
    $('#ml').onclick = e => {
      const k = e.target.dataset.ol;
      if (k) {
        ol = k;
        mu();
      }
    };
  }
  let h = '';
  const W = D.graph?.wr || {},
    gk = [S.tier, S.tier.replace('_plus', ''), 'all'].find(k => W[k]?.length > 2);
  if (!vid && gk) h += `<div><p class="lab">${X('Daily win rate,', 'Günlük kazanma oranı,')} ${TIER[gk]}</p>${dayChart(D, gk)}</div>`;
  const len = D.time?.n && lengthChart(D.time);
  if (len)
    h += `<div><p class="lab">${X('Win rate by game length in minutes, against the average', 'Dakika olarak maç süresine göre kazanma oranı, ortalamaya göre')}</p>${len}</div>`;
  if (h) {
    $('#gr').innerHTML = `<h2>${X('Charts', 'Grafikler')}</h2><div class="half">${h}</div>`;
    $('#gr').hidden = false;
  }
  // The history is a page of its own, so it is only fetched once you come near it
  if (!vid) {
    const near = new IntersectionObserver(
      e => {
        if (!e.some(x => x.isIntersecting)) return;
        near.disconnect();
        champHistory(id);
      },
      { rootMargin: '300px' },
    );
    near.observe($('#hist'));
  }
}
app.addEventListener('change', e => {
  if (!('vs' in e.target.dataset)) return;
  const [id, lane] = e.target.dataset.vs.split(':');
  location.hash = link(+id, lane, +e.target.value || 0);
});
