// Practice draft: both teams in tournament order, with what each team is missing and what to pick or ban next
const ORDER = 'Bb Br Bb Br Bb Br Pb Pr Pr Pb Pb Pr Br Bb Br Bb Pr Pb Pb Pr'.split(' ').map(x => ({ ban: x[0] == 'B', side: x[1] }));
// Champions that can start a fight on their own. Riot publishes no such list, so this one is kept by hand.
const ENGAGE = new Set(
  'Alistar Amumu Annie Ashe Bard Camille Diana Fiddlesticks Galio Gnar Gragas Hecarim JarvanIV Kennen Kled KSante Leona Lissandra Malphite Maokai MonkeyKing Nautilus Neeko Nocturne Nunu Ornn Pantheon Pyke Rakan Rammus Rell Sejuani Seraphine Shen Sion Skarner Thresh Vi Volibear Warwick XinZhao Zac'
    .toLowerCase()
    .split(' '),
);
const hasEngage = id => ENGAGE.has(M.champs[id].i.toLowerCase());
const isTank = id => M.champs[id].t.includes('Tank') || M.champs[id].df >= 7;
const isAP = id => M.champs[id].ap > M.champs[id].ad;
const P0 = () => ({ steps: [], used: [], names: ['', ''] });
const prac = () => (S.prac ??= P0());
const sideOf = (s, ban) => ORDER.map((o, i) => (o.side == s && o.ban == ban ? prac().steps[i] : 0)).filter(x => x > 0);
const pracTaken = () => new Set([...prac().steps.filter(x => x > 0), ...prac().used]);

/** What a team has and lacks. Quiet until three picks, when gaps start to matter. */
function needs(ids) {
  if (ids.length < 3) return null;
  const ap = ids.filter(isAP).length,
    left = 5 - ids.length;
  return [
    { k: 'front', ok: ids.some(isTank), yes: X('Has a frontline', 'Ön hat var'), no: X('Needs a frontline', 'Ön hat eksik') },
    { k: 'engage', ok: ids.some(hasEngage), yes: X('Has engage', 'Savaş başlatan var'), no: X('Needs engage', 'Savaş başlatan eksik') },
    { k: 'ap', ok: ap >= 1, yes: X('Has AP damage', 'AP hasar var'), no: X('Needs AP damage', 'AP hasar eksik') },
    {
      k: 'ad',
      ok: ids.length - ap >= 2 || left + ids.length - ap < 2,
      yes: X('Has AD damage', 'AD hasar var'),
      no: X('Needs AD damage', 'AD hasar eksik'),
    },
  ];
}
const pdata = { tier: {}, base: new Map(), team: new Map() };
// Matchups with few games are pulled toward zero. With 2000 one point is worth about one percentage point of win rate:
// measured on games of one patch with the numbers of the patch before (see README)
const shrink = x => (x ? (x[3] * x[5]) / (x[5] + 2000) : 0);

/** Best champions for a team given both drafts: lane strength, matchups, synergy, and filling a gap. */
function suggest(me, opp) {
  const lanes = ids =>
      guess(
        ids,
        ids.map(id => pdata.base.get(id)?.lanes),
        {},
        LS,
      ),
    mine = lanes(me),
    gaps = (needs(me) || []).filter(n => !n.ok).map(n => n.k),
    foe = lanes(opp),
    out = pracTaken(),
    // Nobody on the other side can pick these any more: bans, earlier games and this team's own picks
    off = [...out].filter(id => !opp.includes(id) && pdata.base.has(id)),
    best = new Map();
  for (const l of LS) {
    const open = 1 - mine.reduce((a, p) => a + p[l], 0);
    if (open < 0.5 || !pdata.tier[l]) continue;
    const crowd = crowdOf(pdata.tier[l].rows),
      gone = new Map(off.map(id => [id, { [pdata.base.get(id).lane]: pdata.base.get(id).enemy[l] }]));
    for (const r of pdata.tier[l].rows) {
      if (r.share < 5 || out.has(r.id) || !M.champs[r.id]) continue;
      const foes = opp.reduce((a, e) => a - shrink(pdata.base.get(e)?.enemy[l]?.get(r.id)), 0),
        team = me.reduce((a, e) => a + shrink(pdata.team.get(e)?.[l]?.get(r.id)), 0),
        fills = gaps.filter(k => ({ front: isTank, engage: hasEngage, ap: isAP, ad: id => !isAP(id) })[k](r.id)),
        bans = banEffect(r.id, l, crowd, gone, foe, 1),
        sc = r.wr - pdata.tier[l].avg + foes + team + bans.d,
        pro = inProPlay(pdata.pro, l, r.id);
      if (!(best.get(r.id)?.sc >= sc))
        best.set(r.id, { id: r.id, lane: l, sc, foes, team, bans, fills, pro, rare: isRare(r, l, pdata.pro) && r.pr });
    }
  }
  return [...best.values()].sort((a, b) => b.pro - a.pro || b.sc - a.sc);
}
async function pracLoad(my, paint) {
  const ids = ORDER.map((o, i) => (o.ban ? 0 : prac().steps[i])).filter(x => x > 0),
    off = [...pracTaken()].filter(id => !ids.includes(id)).slice(0, 30),
    map = o => Object.fromEntries(LS.map(l => [l, new Map((o[l] || []).filter(x => x[5] >= 50).map(x => [x[0], x]))])),
    step = () => my == seq && paint();
  const filters = S.tier + S.patch + S.region;
  if (pdata.key != filters) Object.assign(pdata, { key: filters, tier: {}, base: new Map(), team: new Map() });
  await Promise.all(
    [
      proPicks().then(P => ((pdata.pro = P), step())),
      ...LS.filter(l => !pdata.tier[l]).map(l => api('tierlist', { lane: l }).then(r => ((pdata.tier[l] = r.data), step()))),
      ...ids
        .filter(id => !pdata.team.has(id))
        .map(async id => {
          const slug = M.champs[id].s,
            d = (await api('champion/' + slug)).data;
          pdata.base.set(id, { lane: d.header.lane, lanes: d.lanes, enemy: map(d.enemy), time: d.time });
          step();
          const t = await api('team/' + slug, { lane: d.header.lane, patch: S.patch || d.header.patch });
          pdata.team.set(id, map(t.data.team));
          step();
        }),
      // Bans and earlier picks: only how they do against others
      ...off
        .filter(id => !pdata.base.has(id))
        .map(async id => {
          const d = (await api('champion/' + M.champs[id].s)).data;
          pdata.base.set(id, { lane: d.header.lane, lanes: d.lanes, enemy: map(d.enemy), time: d.time });
          step();
        }),
    ].map(p => p.catch(() => {})),
  );
}
function pracAdd(id) {
  const p = prac();
  if (p.steps.length >= ORDER.length || pracTaken().has(id)) return;
  p.steps.push(id);
  save();
  render();
}
async function practiceView(my) {
  const p = prac(),
    at = p.steps.length,
    now = ORDER[at],
    names = [p.names[0] || X('Blue side', 'Mavi taraf'), p.names[1] || X('Red side', 'Kırmızı taraf')];
  if (!$('.pr')) {
    app.innerHTML = `<p class="how" id="how"></p><div class="pr"><div class="pside blue" id="pb"></div><div class="pmid"><p class="lab" id="pt"></p><div class="find big" style="margin:0 0 12px"><input id="pq" autocomplete="off" aria-label="${X('Champion', 'Şampiyon')}" placeholder="${X('Champion name', 'Şampiyon adı')}"><div class="drop" id="pd"></div></div><div id="ps"></div></div><div class="pside red" id="pre"></div></div><div id="pu"></div>`;
    finder($('#pq'), $('#pd'), pracAdd, { undo: pracUndo, rest: () => false });
  }
  $('#how').textContent = at ? '' : modeHelp('prac');
  $('#fx').innerHTML =
    `<button class="btn" data-pundo ${at ? '' : 'disabled'}>${X('Undo', 'Geri al')}</button><button class="btn" data-pnext title="${X('Keeps these picks unavailable, for fearless series', 'Bu pickler kapalı kalır, fearless seriler için')}" ${at ? '' : 'disabled'}>${X('Next game', 'Sonraki maç')}</button><button class="btn" data-preset>${X('Start over', 'Baştan')}</button>`;
  const col = s => {
    const idx = ban => ORDER.map((o, i) => (o.side == s && o.ban == ban ? i : -1)).filter(i => i >= 0),
      ids = sideOf(s, false),
      P = guess(
        ids,
        ids.map(id => pdata.base.get(id)?.lanes),
        {},
        LS,
      ),
      lane = id => LS.reduce((a, l) => (P[ids.indexOf(id)][l] > P[ids.indexOf(id)][a] ? l : a), LS[0]),
      n = needs(ids);
    return `<input class="tn" data-pname="${s == 'b' ? 0 : 1}" value="${esc(p.names[s == 'b' ? 0 : 1])}" placeholder="${names[s == 'b' ? 0 : 1]}" aria-label="${X('Team name', 'Takım adı')}" maxlength="24">
 <div class="row pb">${idx(true)
   .map(i => (p.steps[i] > 0 ? face(p.steps[i], 32) : `<i class="${i == at ? 'now' : ''}"></i>`))
   .join('')}</div>
 ${idx(false)
   .map(i =>
     p.steps[i] > 0
       ? `<a class="pp" href="${link(p.steps[i])}">${art(p.steps[i], 'splash')}<b>${esc(nm(p.steps[i]))}</b><span>${pdata.base.has(p.steps[i]) ? LN[lane(p.steps[i])] : ''}</span></a>`
       : `<div class="pp ${i == at ? 'now' : ''}"></div>`,
   )
   .join('')}
 <div class="need">${n ? n.map(x => `<span class="${x.ok ? 'g' : 'b'}">${x.ok ? '✓' : '!'} ${x.ok ? x.yes : x.no}</span>`).join('') : `<span class="m">${X('Team check starts at three picks', 'Takım analizi üç pickten sonra başlar')}</span>`}${n ? `<span class="m">${peakTime(teamLength(ids.map(id => pdata.base.get(id)?.time)))}</span>` : ''}</div>`;
  };
  const paint = () => {
    if (my != seq || !$('.pr')) return;
    if (!$('.pr').contains(document.activeElement) || !document.activeElement.dataset.pname) {
      $('#pb').innerHTML = col('b');
      $('#pre').innerHTML = col('r');
    }
    const side = now?.side,
      other = side == 'b' ? 'r' : 'b';
    $('#pt').innerHTML = now
      ? `${X('Step', 'Adım')} ${at + 1}/20. <b style="color:var(--t)">${esc(names[side == 'b' ? 0 : 1])}</b> ${now.ban ? X('bans', 'banlıyor') : X('picks', 'pickliyor')}`
      : X('Draft complete', 'Draft bitti');
    const L = now
      ? now.ban
        ? suggest(sideOf(other, false), sideOf(side, false))
        : suggest(sideOf(side, false), sideOf(other, false))
      : [];
    const why = x =>
      [
        ...x.fills.map(
          k =>
            ({
              front: X('frontline', 'ön hat'),
              engage: X('engage', 'savaş başlatır'),
              ap: X('AP damage', 'AP hasar'),
              ad: X('AD damage', 'AD hasar'),
            })[k],
        ),
        x.foes > 0.7 ? X('good matchups', 'eşleşmeleri iyi') : '',
        x.team > 0.7 ? X('fits the team', 'takıma uyuyor') : '',
        x.bans.by[0]?.[1] >= 0.5 ? X(`${esc(nm(x.bans.by[0][0]))} is out`, `${esc(nm(x.bans.by[0][0]))} yok`) : '',
      ]
        .filter(Boolean)
        .join(', ');
    const top = $('#ps .psl')?.scrollTop || 0;
    $('#ps').innerHTML = now
      ? `<p class="lab">${now.ban ? X('Strongest champions for the other team', 'Karşı takımın işine en çok yarayanlar') : X('Best picks right now', 'Şu an en iyi pickler')}</p><div class="psl">${L.slice(
          0,
          60,
        )
          .map(
            x =>
              `<button class="pl ps" data-padd="${x.id}" ${x.rare ? `title="${esc(rareTip(x.rare))}"` : ''}>${face(x.id, 40)}<span class="nm">${esc(nm(x.id))}<small>${LN[x.lane]}${why(x) ? ', ' + why(x) : ''}${x.rare ? `, <span class="warn">${X('rare pick', 'nadir pick')}</span>` : ''}</small></span><b class="${cl(x.sc)}">${sg(x.sc)}</b></button>`,
          )
          .join(
            '',
          )}${L.length ? '' : `<p class="m">${X('Loading…', 'Yükleniyor…')}</p>`}</div><button class="lnk" data-padd="-1">${now.ban ? X('Skip this ban', 'Bu banı geç') : X('Skip this pick', 'Bu picki geç')}</button>`
      : ['b', 'r']
          .map((s, i) => {
            const bad = (needs(sideOf(s, false)) || []).filter(n => !n.ok);
            return `<p style="margin-bottom:10px"><b>${esc(names[i])}</b><br><span class="${bad.length ? 'b' : 'g'}">${bad.length ? bad.map(n => n.no).join('. ') : X('No obvious gaps', 'Belirgin eksik yok')}</span></p>`;
          })
          .join('');
    if ($('#ps .psl')) $('#ps .psl').scrollTop = top;
    $('#pu').innerHTML =
      `${p.used.length ? `<div class="foe bans" style="margin-top:10px;min-height:0"><span class="m">${X('Used earlier', 'Önceden kullanılan')}</span>${p.used.map(id => face(id, 30)).join('')}</div>` : ''}<p class="m" style="font-size:13px;margin-top:14px">${teamWarning()}<br>${X('Scores add lane strength, matchups, synergy and bans. Champions pros pick in that lane come first. Frontline and engage come from champion roles, so treat them as a hint.', 'Puan; koridor gücü, eşleşme, takım uyumu ve banların toplamı. Proların o koridorda oynadıkları önce gelir. Ön hat ve savaş başlatma şampiyon rollerine göre, ipucu olarak bak.')}</p>`;
  };
  paint();
  $('#pq').disabled = !now;
  if (now && !document.activeElement.dataset.pname) $('#pq').focus();
  await pracLoad(my, paint);
  if (my == seq) paint();
}
function pracUndo() {
  prac().steps.pop();
  save();
  render();
}
function pracOpen(g) {
  const pool = { bB: g.ab, rB: g.bb, bP: g.ap, rP: g.bp };
  const left = Object.fromEntries(Object.entries(pool).map(([k, v]) => [k, v.map(champByName).filter(Boolean)]));
  S.prac = {
    steps: ORDER.map(o => left[o.side + (o.ban ? 'B' : 'P')].shift() || -1),
    used: [],
    names: [teamName(g.a), teamName(g.b)].map(n => n.slice(0, 24)),
  };
  save();
  location.hash = '#/prac';
}
app.addEventListener('input', e => {
  const i = e.target.dataset.pname;
  if (i) {
    prac().names[i] = e.target.value;
    save();
  }
});
