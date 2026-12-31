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
function line(d, y, lab, fm) {
  const a = y.map(Number),
    lo = Math.min(...a),
    hi = Math.max(...a),
    p = (hi - lo) * 0.15 || 1,
    X = i => 42 + (i * 548) / (a.length - 1 || 1),
    Y = v => 122 - ((v - lo + p) / (hi - lo + 2 * p)) * 112;
  return `<svg viewBox="0 0 600 150" role="img" aria-label="${lab}"><g stroke="var(--up)"><path d="M42 ${Y(lo)}H590M42 ${Y(hi)}H590"/></g><text x="0" y="${Y(hi) + 4}">${f(hi)}</text><text x="0" y="${Y(lo) + 4}">${f(lo)}</text><polyline fill="none" stroke="var(--t)" stroke-width="2" stroke-linejoin="round" points="${a.map((v, i) => X(i) + ',' + Y(v)).join(' ')}"/>${a.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="7" fill="transparent"><title>${esc(d[i])}: ${pc(v, 2)}</title></circle>`).join('')}${fm(X)}</svg>`;
}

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
  app.innerHTML = `<div class="hero">${heroArt(id)}<div class="row wrap" style="align-items:end"><div><h1>${esc(nm(id))}</h1><p style="margin-top:10px;font-size:17px">${vid ? '' : H.tier != '?' ? `${badge(H.tier)} ${LN[L]} ` : LN[L] + ' '}${vsSelect(id, vid, L, all)}${vid ? ` <a class="lnk" href="${link(id, L)}"><u>${X('General build', 'Genel build')}</u></a>` : ''} ${star(id)}</p></div>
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
 ${vid ? '' : `<details class="more" id="hd"><summary>${X('Recent changes', 'Son değişiklikler')}</summary><div id="hist">${loader()}</div></details>`}
 <details class="more"><summary>${X('More items and charts', 'Diğer eşyalar ve grafikler')}</summary><div class="opt">${[
   [X('Boots', 'Ayakkabı'), D.boots],
   ...D.items.map((x, i) => [X('Item ' + (i + 1), i + 1 + '. eşya'), x]),
 ]
   .map(
     ([t, a]) =>
       `<div><p class="lab">${t}</p>${(a || [])
         .filter(x => M.items[x[0]] && x[3] >= (vid ? 20 : 100))
         .slice(0, 6)
         .map(
           x =>
             `<div data-more="${X('Picked', 'Seçilme')} ${pc(x[2])}, ${kn(x[3])} ${X('games', 'maç')}">${item(x[0], 34)}<span>${f(x[1])}</span></div>`,
         )
         .join('')}</div>`,
   )
   .join('')}</div><div class="half" id="gr" style="margin-top:30px"></div></details>${sorry(r)}`;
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
  const tk = S.tier.replace('_plus', ''),
    W = D.graph?.wr || {},
    gk = tk in W ? tk : S.tier in W ? S.tier : 'all';
  if (!vid && W[gk]?.length > 2) {
    const d = D.graph.dates,
      q = x => esc(x.slice(5).split('-').reverse().join('.'));
    h += `<div><p class="lab">${X('Daily win rate,', 'Günlük kazanma oranı,')} ${TIER[gk]}</p>${line(d, W[gk], X('Daily win rate', 'Günlük kazanma oranı'), () => `<text x="42" y="146">${q(d[0])}</text><text x="590" y="146" text-anchor="end">${q(d.at(-1))}</text>`)}</div>`;
  }
  if (D.time?.n) {
    const K = ['0–15', '15–20', '20–25', '25–30', '30–35', '35–40', '40+'],
      i = [1, 2, 3, 4, 5, 6, 7].filter(k => D.time.n[k] >= 30);
    if (i.length > 2)
      h += `<div><p class="lab">${X('Win rate by game length, minutes', 'Maç süresine göre kazanma oranı, dakika')}</p>${line(
        i.map(k => K[k - 1]),
        i.map(k => (D.time.w[k] / D.time.n[k]) * 100),
        X('Win rate by game length', 'Maç süresine göre kazanma'),
        X => i.map((k, j) => `<text x="${X(j)}" y="146" text-anchor="${j == i.length - 1 ? 'end' : 'middle'}">${K[k - 1]}</text>`).join(''),
      )}</div>`;
  }
  $('#gr').innerHTML = h;
  $('#hd')?.addEventListener('toggle', () => champHistory(id), { once: true });
}
app.addEventListener('change', e => {
  if (!('vs' in e.target.dataset)) return;
  const [id, lane] = e.target.dataset.vs.split(':');
  location.hash = link(+id, lane, +e.target.value || 0);
});
