// Draft page: lane guessing, scoring and suggestions
// Solo Q and Competitive each keep their own draft and rank/patch/region settings.
const KEEP = ['tier', 'patch', 'region', 'enemies', 'allies', 'bans', 'used', 'locks', 'alocks'];
function play(m) {
  if (m == S.play) return;
  S.saved[S.play] = Object.fromEntries(KEEP.map(k => [k, S[k]]));
  Object.assign(S, {
    enemies: [],
    allies: [],
    bans: [],
    used: [],
    locks: {},
    alocks: {},
    ...(m == 'comp' ? { tier: 'master_plus', patch: '30', region: 'all' } : { tier: 'emerald_plus', patch: '', region: 'all' }),
    ...S.saved[m],
  });
  S.play = m;
  sel = 0;
  save();
}
const MAX = { enemies: 5, allies: 4, bans: 10, used: 40 },
  LK = { enemies: 'locks', allies: 'alocks' };
// Who is in which lane? Weighs every possible assignment by how often each champion is played there.
function guess(ids, shares, locks, lanes) {
  const P = ids.map(() => Object.fromEntries(LS.map(l => [l, 0])));
  let tot = 0;
  const go = (i, used, w, pick) => {
    if (i == ids.length) {
      tot += w;
      pick.forEach((l, k) => (P[k][l] += w));
      return;
    }
    for (const l of lanes) {
      if (used.includes(l)) continue;
      const lk = locks[ids[i]];
      if (lk && lanes.includes(lk) && lk != l) continue;
      go(i + 1, [...used, l], w * (lk ? 1 : Math.max(shares[i]?.[l] ?? 20, 0.2) / 100), [...pick, l]);
    }
  };
  go(0, [], 1, []);
  if (tot) P.forEach(p => LS.forEach(l => (p[l] /= tot)));
  return P;
}
// Rare picks are played by a few people who play little else, which lifts their win rate above what most would get.
// Under one game in 200 a suggestion carries a warning, unless professionals pick it there.
// Your own champions only matter when "My champions in suggestions" is on in Settings.
const inPool = id => S.own && S.pool.includes(id);
const isRare = (r, l, P) => r.pr < 0.5 && !inPool(r.id) && !proCount(P, l, r.id);
const rareTip = pr =>
  X(
    `Rare pick: ${pc(pr, 2)} of games in this lane. Mostly played by people who play little else, so expect less than the number says`,
    `Nadir pick: bu koridordaki maçların ${pc(pr, 2)} kadarı. Çoğunlukla onu ana şampiyonu yapanlar oynuyor, sayının altında kalabilirsin`,
  );
// Your own ranked games this season on each champion, from the account marked as yours
let own = { of: '', m: new Map() };
async function loadOwn() {
  const who = S.own && S.main ? pk(S.main) : '';
  if (own.of != who) own = { of: who, m: new Map() };
  if (!who) return;
  const { region, name, tag } = S.main,
    r = await ask('player', { region, name, tag, light: 1 }).catch(() => null);
  if (r && own.of == who) own.m = new Map((r.data.most_champions?.champion_stats || []).filter(c => c.play >= 5).map(c => [c.id, c]));
}
const ownRate = c => (c.win / c.play) * 100;
const taken = () => [...S.enemies, ...S.allies, ...S.bans, ...S.used];
function add(k, id) {
  if (!taken().includes(id) && S[k].length < MAX[k]) S[k].push(id);
  askOwn = false;
  sel = 0;
  save();
  draftView(++seq);
}
// Fearless series: everything both teams picked is closed from now on, the rest starts over.
// Your own pick is never typed into the draft, so the Fearless field asks for it next.
let askOwn = false;
function nextGame() {
  Object.assign(S, {
    used: [...new Set([...S.used, ...S.allies, ...S.enemies])].slice(0, MAX.used),
    enemies: [],
    allies: [],
    bans: [],
    locks: {},
    alocks: {},
  });
  sel = 0;
  askOwn = true;
  save();
  draftView(++seq);
  $('#i-used')?.focus();
}
function drop(k, id) {
  S[k] = S[k].filter(x => x != id);
  if (LK[k]) delete S[LK[k]][id];
  sel = 0;
  save();
  draftView(++seq);
}
/** How many games each champion has in a lane, and all of them together */
const crowdOf = rows => ({ n: new Map(rows.map(r => [r.id, r.n])), all: rows.reduce((a, r) => a + r.n, 0) });
/**
 * What the bans mean for a pick, from real games only. Its win rate includes the games against a banned champion, so
 * without that opponent it gets better or worse, by how often they meet and how those games go.
 *
 * How often they meet also shows who gets picked as a counter: more often than against others. In half of those games the
 * opponent chose second, and only then could it be a counter, so an enemy who still has to pick does it twice as much.
 * Lanes the enemy has filled do not count.
 *
 * gone maps a champion to { lane it plays: its numbers against this lane }, foes are the lane chances of the enemies.
 */
function banEffect(id, lane, crowd, gone, foes, weight) {
  const games = crowd.n.get(id),
    by = new Map();
  if (games)
    for (const [b, lanes] of gone)
      for (const l in lanes) {
        const x = lanes[l]?.get(id),
          filled = foes.reduce((a, p) => a + (p[l] || 0), 0),
          open = 1 - Math.min(1, filled);
        if (!x || open < 0.2) continue;
        const met = x[5] / games,
          usual = l == lane && crowd.n.has(b) ? crowd.n.get(b) / crowd.all : met,
          share = Math.min(0.5, Math.max(0, 2 * met - usual)),
          edge = shrink(x);
        by.set(b, (by.get(b) || 0) + ((share * edge) / (1 - share)) * open * (l == lane ? weight : 1));
      }
  const all = [...by].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  return { d: all.reduce((a, x) => a + x[1], 0), by: all.filter(x => Math.abs(x[1]) >= 0.1) };
}
async function draftView(my) {
  const comp = S.play == 'comp',
    lane = S.lane,
    keys = comp ? ['allies', 'enemies', 'bans', 'used'] : ['allies', 'enemies', 'bans'];
  if ($('#dv')?.dataset.p != S.play) {
    app.innerHTML = `<div id="dv" data-p="${S.play}" class="comp">${keys.map(k => `<div class="foe ${k == 'used' ? 'bans' : k}"><span class="m" ${k == 'used' ? `title="${X('Fearless is a best of 3 or 5 where a champion can be played once in the whole series. Playing a single game? Leave this empty.', 'Fearless, bir şampiyonun tüm seride bir kez oynanabildiği BO3 ya da BO5 formatıdır. Tek maç oynuyorsan boş bırak.')}"` : ''} id="l-${k}" style="padding-top:16px">${PH[k][1]}</span><div id="s-${k}" style="display:contents"></div><div class="find"><input id="i-${k}" autocomplete="off" aria-label="${PH[k][1]}, ${X('add', 'ekle')}"><div class="drop" id="d-${k}"></div></div></div>`).join('')}</div><p class="how" id="how"></p>${comp ? '<div class="banrow" id="bn"></div>' : ''}<div id="pk"></div>`;
    for (const k of keys)
      finder($('#i-' + k), $('#d-' + k), id => add(k, id), {
        undo() {
          const x = S[k].at(-1);
          if (x) drop(k, x);
        },
        rest(v) {
          const x = S[k].at(-1);
          return (
            x &&
            M.champs[x].n
              .split(/[ '.&]+/)
              .slice(1)
              .some(w => norm(w) == v)
          );
        },
      });
    $('#i-enemies').focus();
  }
  const mk = (k, lanes) => {
    const ids = [...S[k]];
    return { k, ids, lanes, base: ids.map(() => null), extra: ids.map(() => ({})), P: guess(ids, [], S[LK[k]], lanes) };
  };
  const en = mk('enemies', LS),
    al = mk(
      'allies',
      LS.filter(l => l != lane),
    ),
    sides = [en, al];
  $('#how').textContent = keys.some(k => S[k].length) ? '' : modeHelp(S.play);
  let t;
  for (const k of keys) {
    const i = $('#i-' + k);
    i.placeholder =
      k == 'used' && askOwn
        ? X('Your own pick', 'Senin pickin')
        : S[k].length
          ? k == 'bans' || k == 'used'
            ? X('Add', 'Ekle')
            : X('Next', 'Sıradaki')
          : PH[k][0];
    i.parentNode.hidden = S[k].length >= MAX[k];
  }
  for (const k of ['bans', 'used'])
    if (keys.includes(k))
      $('#s-' + k).innerHTML = S[k]
        .map(
          id =>
            `<div class="e"><button data-rm="${k}:${id}" title="${esc(nm(id))}${X(', remove', ', çıkar')}" aria-label="${esc(nm(id))} ${X('remove', 'çıkar')}">${face(id, 30)}</button></div>`,
        )
        .join('');
  const slots = s => {
    const box = $('#s-' + s.k);
    if (!box || (box.contains(document.activeElement) && document.activeElement.tagName == 'SELECT')) return;
    box.innerHTML =
      s.ids
        .map((id, i) => {
          const lk = S[LK[s.k]][id],
            p = s.P[i],
            b = LS.reduce((a, l) => (p[l] > p[a] ? l : a), s.lanes[0]),
            ok = s.base[i]?.data;
          return `<div class="e"><button data-rm="${s.k}:${id}" title="${esc(nm(id))}${X(', remove', ', çıkar')}" aria-label="${esc(nm(id))} ${X('remove', 'çıkar')}">${face(id, 54)}</button><select data-lock="${s.k}:${id}" class="${lk ? 'lk' : ''}" aria-label="${esc(nm(id))} ${X('lane', 'koridoru')}" title="${X('Lane guess', 'Koridor tahmini')}${ok ? `: ${pc(p[b] * 100, 0)}` : ''}${X('. Click to change', '. Değiştirmek için tıkla')}">${ok || lk ? '' : '<option value="">…</option>'}${s.lanes.map(l => `<option value="${l}" ${(lk || (ok && b)) == l ? 'selected' : ''}>${LN[l]}${!lk && ok && b == l && p[b] < 0.75 ? ' ?' : ''}</option>`).join('')}${lk ? `<option value="">${X('Guess', 'Tahmin et')}</option>` : ''}</select></div>`;
        })
        .join('') + '<div class="slot"></div>'.repeat(MAX[s.k] - s.ids.length);
  };
  sides.forEach(slots);
  $('#fx').innerHTML =
    `${lobbyOn ? `<span class="onair" title="${X('Picks and bans come from the League client', 'Pickler ve banlar LoL istemcisinden geliyor')}">${X('Reading champion select', 'Şampiyon seçimi okunuyor')}${comp || !S.bans.length ? '' : `, ${S.bans.length} ${S.bans.length == 1 ? 'ban' : X('bans', 'ban')}`}</span>` : ''}<button class="btn ${S.poolOnly ? 'on' : ''}" data-pool aria-pressed="${S.poolOnly}">${S.poolOnly ? X('★ My pool', '★ Havuzum') : X('☆ My pool', '☆ Havuzum')}</button>${S.poolOnly ? `<a class="btn" href="#/settings/lists">${X('Edit pool', 'Havuzu düzenle')}</a>` : ''}${comp && (S.allies.length || S.enemies.length) ? `<button class="btn" data-nextgame title="${X('Close these picks for the rest of the series', 'Bu pickleri serinin kalanı için kapat')}">${X('Next game', 'Sonraki maç')}</button>` : ''}${!comp && S.enemies.length ? `<button class="btn" data-compare title="${X('Both teams side by side, with the selected pick as yours', 'İki takım yan yana, seçili pick seninki olarak')}">${X('Compare teams', 'Takımları karşılaştır')}</button>` : ''}${keys.some(k => S[k].length) ? `<button class="btn" data-clear>${comp && S.used.length ? X('New series', 'Yeni seri') : X('New draft', 'Yeni draft')}</button>` : ''}`;
  try {
    t = await api('tierlist', { lane });
  } catch (e) {
    if (my == seq) $('#pk').innerHTML = fail(e);
    return;
  }
  const P = comp ? await proPicks() : null;
  if (my != seq || !$('#pk')) return;
  const rate = (s, i, cid) => {
    let v = 0,
      w = 0,
      x0 = null,
      bp = 0;
    for (const l in s.extra[i]) {
      const x = s.extra[i][l]?.get(cid),
        p = s.P[i][l];
      if (!x || !(p > 0)) continue;
      v += p * shrink(x);
      w += p;
      if (p > bp) {
        bp = p;
        x0 = x;
      }
    }
    return w ? { d: (s == en ? -v : v) / w, x: x0 } : null;
  };
  let last = '';
  const tiers = {};
  /** What to ban: strong in a lane the enemy still has open, and good against the teammates already picked */
  const paintBans = () => {
    const box = $('#bn');
    if (my != seq || !box) return;
    box.hidden = en.ids.length >= MAX.enemies || S.bans.length >= MAX.bans;
    const out = taken(),
      best = new Map();
    for (const l in tiers) {
      if (en.P.reduce((a, p) => a + p[l], 0) > 0.6) continue;
      const foe = al.base.map(b => new Map((b?.data?.enemy[l] || []).filter(x => x[5] >= 50).map(x => [x[0], x])));
      for (const r of tiers[l].rows) {
        if (r.share < 5 || out.includes(r.id) || !M.champs[r.id]) continue;
        const vs = foe.reduce((a, m) => a - shrink(m.get(r.id)), 0),
          sc = r.wr - tiers[l].avg + vs;
        if (!(best.get(r.id)?.sc >= sc)) best.set(r.id, { id: r.id, l, sc, vs, pro: inProPlay(P, l, r.id), rare: isRare(r, l, P) && r.pr });
      }
    }
    const top = [...best.values()]
        .filter(x => x.sc > 0)
        .sort((a, b) => b.pro - a.pro || b.sc - a.sc)
        .slice(0, 40),
      at = box.querySelector('div')?.scrollLeft || 0;
    box.innerHTML =
      `<b>${X('Good bans', 'İyi banlar')}</b><div tabindex="0" aria-label="${X('Good bans, scroll for more', 'İyi banlar, devamı için kaydır')}">` +
      top
        .map(
          x =>
            `<button data-ban="${x.id}" class="${x.rare ? 'rare' : ''}" title="${esc(`${x.rare ? rareTip(x.rare) + '. ' : ''}${LN[x.l]}, ${sg(x.sc)}${al.ids.length ? X(`, against your team ${sg(x.vs)}`, `, takımına karşı ${sg(x.vs)}`) : ''}. ${X('Click when it is banned', 'Banlanınca tıkla')}`)}">${face(x.id, 26)}${esc(nm(x.id))}</button>`,
        )
        .join('') +
      '</div>';
    box.querySelector('div').scrollLeft = at;
  };
  // Matchups of the champions the enemy cannot pick any more: id to { lane they play: their numbers against this lane }
  const gone = new Map();
  const crowd = crowdOf(t.data.rows),
    banPoints = id => banEffect(id, lane, crowd, gone, en.P, comp ? 1 : S.opp);
  /**
   * How the two teams stand without the pick, what the selected pick brings alone and with whom, and the pick that does the
   * most without help. All in the same points as the suggestions.
   */
  const planOf = (L, cur) => {
    const lead = L => (L ? L.data.header.wr - L.data.header.avgWr : 0),
      laneOf = (s, i) => LS.reduce((a, l) => (s.P[i][l] > s.P[i][a] ? l : a), LS[0]),
      ours = al.base.reduce((a, b) => a + lead(b?.data && b), 0),
      theirs = en.base.reduce((a, b) => a + lead(b?.data && b), 0),
      fights = al.base.reduce(
        (a, b, i) => a + en.ids.reduce((q, e, k) => q + shrink(b?.data?.enemy[laneOf(en, k)]?.find(x => x[0] == e)), 0),
        0,
      ),
      alone = r => r.sc - t.data.avg - r.sa,
      best = L.filter(r => !r.rare && r.pro).sort((a, b) => alone(b) - alone(a))[0];
    return {
      known: al.ids.length >= 3 && en.ids.length >= 3,
      before: ours - theirs + fights,
      alone: alone(cur),
      team: cur.sa,
      partners: al.ids
        .map((id, i) => ({ id, d: cur.a[i]?.d ?? 0 }))
        .sort((a, b) => b.d - a.d)
        .slice(0, 2)
        .filter(x => x.d > 0.5),
      best: best && { id: best.id, v: alone(best) },
    };
  };
  const paint = () => {
    if (my != seq || !$('#pk')) return;
    const any = en.ids.length + al.ids.length + gone.size;
    const bad = sides.flatMap(s => s.ids.filter((_, i) => s.base[i]?.error || s.miss?.[i])),
      out = taken();
    let L = t.data.rows
      .filter(r => (r.share >= 5 || r.id == sel) && !out.includes(r.id) && (!S.poolOnly || S.pool.includes(r.id)))
      .map(r => {
        const v = en.ids.map((_, i) => rate(en, i, r.id)),
          a = al.ids.map((_, i) => rate(al, i, r.id));
        // The lane opponent counts like the others unless Settings say otherwise, scaled by how sure we are of their lane
        const se = v.reduce((q, x, i) => q + (x ? x.d * (comp ? 1 : 1 + (S.opp - 1) * en.P[i][lane]) : 0), 0),
          sa = a.reduce((q, x) => q + (x ? x.d : 0), 0);
        const bp = banPoints(r.id);
        const mine = S.own ? own.m.get(r.id) : null;
        return {
          ...r,
          mine,
          rare: isRare(r, lane, P) && !(mine?.play >= 10) && r.pr,
          v,
          a,
          se,
          sa,
          pro: inProPlay(P, lane, r.id),
          pn: proCount(P, lane, r.id),
          bp,
          sc: r.wr + se + sa + bp.d,
        };
      });
    L.sort((a, b) => (any ? b.pro - a.pro || b.sc - a.sc : P ? b.pn - a.pn || a.rank - b.rank : a.rank - b.rank));
    const oi = en.ids
        .map((e, i) => i)
        .filter(i => en.base[i]?.data && en.P[i][lane] > 0.3)
        .sort((a, b) => en.P[b][lane] - en.P[a][lane])[0],
      cur = L.find(r => r.id == sel) || L[0];
    const li = (ids, v) => ids.map((e, k) => nm(e) + ' ' + (v[k] ? sg(v[k].d) : X('no data', 'veri yok'))),
      tip = r =>
        [
          ...(al.ids.length && en.ids.length ? [X('Enemies:', 'Rakipler:')] : []),
          ...li(en.ids, r.v),
          ...(al.ids.length ? [X('Team:', 'Takım:'), ...li(al.ids, r.a)] : []),
          ...(r.bp.by.length
            ? [X('Out of the game:', 'Oyunda olmayanlar:'), ...r.bp.by.slice(0, 4).map(([b, v]) => nm(b) + ' ' + sg(v))]
            : []),
          ...(P ? [X(`Pro: ${r.pn} of ${P.n} games`, `Pro: ${P.n} maçın ${r.pn} tanesi`)] : []),
          ...(fx && fx(r) ? ['Flex'] : []),
          ...(r.mine
            ? [
                X(
                  `You: ${pc(ownRate(r.mine), 0)} in ${r.mine.play} games this season`,
                  `Sen: bu sezon ${r.mine.play} maçta ${pc(ownRate(r.mine), 0)}`,
                ),
              ]
            : []),
          ...(r.rare ? [rareTip(r.rare)] : []),
        ].join('\n');
    const big = r => (any ? sg(r.sc - t.data.avg) : P ? pc((r.pn / P.n) * 100, 0) : pc(r.sc)),
      fx = comp && r_flex;
    const parts = r =>
      [
        en.ids.length ? [X('enemies', 'rakip'), r.se] : 0,
        al.ids.length ? [X('team', 'takım'), r.sa] : 0,
        gone.size ? [X('bans', 'ban'), r.bp.d] : 0,
      ].filter(Boolean);
    // The card shows the biggest reason only, the tooltip has all of them
    const why = r => {
      const [k, v] = parts(r).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0] || [];
      return k ? k + ' ' + sg(v) : '';
    };
    const note = r =>
      !any && P
        ? `<span>${r.pn ? X('of pro games', 'pro maçta') : X('no pro games', 'pro maçta yok')}</span>`
        : !any
          ? `<span>${X('win rate', X('win rate', 'kazanma'))}${fx && fx(r) ? ', flex' : ''}</span>`
          : comp
            ? `<span>${why(r)}</span>`
            : S.bans.includes(r.bp.by[0]?.[0]) && r.bp.by[0][1] >= 0.5 && !(oi != null && r.v[oi])
              ? `<span class="g">${X(`${esc(nm(r.bp.by[0][0]))} banned`, `${esc(nm(r.bp.by[0][0]))} banlı`)} ${sg(r.bp.by[0][1])}</span>`
              : oi != null && r.v[oi]
                ? `<span class="${cl(r.v[oi].d)}">${X('vs ', '') + esc(nm(en.ids[oi])) + X('', ' karşısında')} ${sg(r.v[oi].d)}</span>`
                : al.ids.length
                  ? `<span>${why(r)}</span>`
                  : `<span>${pc(r.wr)} ${X('win rate overall', 'genel kazanma')}</span>`;
    const about = `<p class="m" style="margin:12px 0 0;font-size:13px">${comp && any ? teamWarning() + '<br>' : ''}${!any ? (P ? X('Ordered by how often pros pick them in this lane.', 'Proların bu koridorda ne sıklıkla seçtiğine göre dizili.') : X('Numbers are win rates, ordered by tier.', 'Sayılar kazanma oranı, sıra tier’a göre.')) : comp ? X('The number adds up strength, matchups and synergy from high-rank solo queue. Champions pros pick in this lane come first.', 'Sayı; yüksek lig solo Q’daki güç, eşleşme ve uyumun toplamı. Proların bu koridorda oynadıkları önce gelir.') : X('The number is your estimated edge over an average pick.', 'Sayı, ortalama bir picke göre tahmini avantajın.') + (S.opp > 1 ? X(` Your lane opponent counts ${S.opp}×.`, ` Koridor rakibin ${f(S.opp, S.opp % 1 ? 1 : 0)} kat sayılır.`) : '')}${S.bans.length ? X(' Banned counters raise a pick, banned easy opponents lower it.', ' Counter’ı banlanan pick yükselir, rahat rakibi banlanan düşer.') : ''} ${X('Press 1–5 to choose a card.', '1–5 tuşlarıyla kart seçebilirsin.')}</p>`;
    const html =
      (L.length
        ? `${comp ? `<b class="pickt">${X('Good picks', 'İyi pickler')}</b>` : ''}<div class="cards">${L.slice(0, 5)
            .map(
              r =>
                `<button class="card ${r == cur ? 'on' : ''}" data-sel="${r.id}" title="${esc(tip(r))}">${r.rare ? `<em>${X('Rare pick', 'Nadir pick')}</em>` : r.mine ? `<em class="me">${X('You', 'Sen')} ${pc(ownRate(r.mine), 0)}</em>` : ''}${face(r.id, 46)}<div><b>${esc(nm(r.id))}${inPool(r.id) ? ' <span class="st">★</span>' : ''}</b>${note(r)}</div><i>${big(r)}</i></button>`,
            )
            .join('')}</div><div class="strip" id="qb"></div><div id="gl"></div>${about}<div class="rest">${L.slice(5)
            .map(
              (r, i, R) =>
                `${any && !r.pro && (i ? R[i - 1].pro : true) ? `<p class="m">${X('Not picked here in recent pro games', 'Son pro maçlarda burada seçilmeyenler')}</p>` : ''}<button class="mini ${r == cur ? 'on' : ''} ${r.rare ? 'rare' : inPool(r.id) ? 'inpool' : ''}" data-sel="${r.id}" title="${esc(nm(r.id) + '\n' + tip(r))}">${face(r.id, 46)}${big(r)}</button>`,
            )
            .join('')}</div>`
        : `<p class="m" style="margin-top:30px">${S.poolOnly ? X('Nobody in your pool fits this lane. Press Edit pool above to add champions.', 'Bu koridorda havuzunda uygun kimse yok. Eklemek için yukarıdaki Havuzu düzenle’ye bas.') : X('No champions match these settings.', 'Bu ayarlarla şampiyon yok.')}</p>`) +
      (bad.length
        ? `<p class="b" style="margin-top:20px">${X('Could not load:', 'Verisi alınamadı:')} ${bad.map(nm).map(esc).join(', ')}</p>`
        : '') +
      sorry(t);
    if (html != last) {
      const q = $('#qb')?.innerHTML;
      $('#pk').innerHTML = last = html;
      if (q && $('#qb') && qid == cur?.id + lane + S.mode + S.mix) $('#qb').innerHTML = q;
    }
    if (cur) {
      const time = s => s.base.map(b => b?.data?.time).filter(Boolean);
      const facts = s =>
          s.ids.map((id, i) => ({ id, time: s.base[i]?.data?.time, damage: s.base[i]?.data?.header.damage })).filter(x => x.time),
        settled = sides.every(s => s.base.every(Boolean)),
        // The other top picks are only looked at once both teams are known, so typing stays fast
        others = settled && en.ids.length > 1 ? L.slice(0, 5) : [];
      Promise.all(
        [cur, ...others].map(x =>
          api('champion/' + M.champs[x.id].s, { lane }).then(
            r => ({ id: x.id, time: r.data.time, damage: r.data.header.damage }),
            () => null,
          ),
        ),
      ).then(([me, ...options]) => {
        if (my != seq || !$('#gl') || want != cur.id || !me) return;
        const versus = en.ids.map((id, i) => ({ id, d: cur.v[i]?.d ?? 0 }));
        $('#gl').innerHTML =
          lengthRow([me.time, ...time(al)], time(en), cur.id) +
          (settled
            ? coachPanel(
                coachNotes({
                  plan: planOf(L, cur),
                  rare: cur.rare,
                  record: cur.mine,
                  cur: me,
                  mine: facts(al),
                  foes: facts(en),
                  options: options.filter(Boolean),
                  versus,
                }),
              )
            : '');
      });
    }
    if (cur)
      quick(cur.id, {
        opp: oi != null ? en.ids[oi] : 0,
        ok: () => my == seq,
        dmg: al.base.map(b => b?.data?.header.damage).filter(Boolean),
        // Every enemy with the lane they are most likely in, once that is known
        foes: en.base.every(b => b)
          ? en.ids.map((id, i) => [id, LS.reduce((a, l) => (en.P[i][l] > en.P[i][a] ? l : a), LS[0])]).filter((x, i) => en.base[i].data)
          : [],
      });
    if (sides.every(s => s.base.every(Boolean))) L.slice(0, 5).forEach(r => api('champion/' + M.champs[r.id].s, { lane }).catch(() => {}));
  };
  const toMap = a => new Map(a.filter(x => x[5] >= 50).map(x => [x[0], x]));
  const settle = s => {
    s.P = guess(
      s.ids,
      s.base.map(b => b?.data?.lanes),
      S[LK[s.k]],
      s.lanes,
    );
    if (my == seq) slots(s);
    paint();
    if (comp && Object.keys(tiers).length) paintBans();
  };
  if (comp) {
    paintBans();
    Promise.all(
      LS.map(l =>
        api('tierlist', { lane: l })
          .then(r => (tiers[l] = r.data))
          .catch(() => {}),
      ),
    ).then(paintBans);
  }
  paint();
  // Never waited for: the draft works the same without it
  loadOwn().then(() => my == seq && paint());
  await Promise.all(
    sides.flatMap(s =>
      s.ids.map((id, i) =>
        api('champion/' + M.champs[id].s)
          .then(
            r => {
              s.base[i] = r;
              if (s == en) s.extra[i][r.data.header.lane] = toMap(r.data.enemy[lane]);
            },
            () => (s.base[i] = { error: 1 }),
          )
          .then(() => {
            if (my == seq) settle(s);
          }),
      ),
    ),
  );
  if (my != seq) return;
  // Teammates' champions are off the table for the enemy as well, and their numbers are here already
  const off = [...S.bans, ...(comp ? S.used : [])].slice(0, 20),
    put = (id, D) => gone.set(id, { ...gone.get(id), [D.header.lane]: toMap(D.enemy[lane]) });
  al.ids.forEach((id, i) => al.base[i]?.data && put(id, al.base[i].data));
  if (al.ids.length) paint();
  Promise.all(
    off.map(async id => {
      const D = (await api('champion/' + M.champs[id].s).catch(() => null))?.data;
      if (!D) return;
      put(id, D);
      // Played in your lane as well, but not mainly
      if (D.header.lane != lane && D.lanes?.[lane] >= 8) {
        const here = (await api('champion/' + M.champs[id].s, { lane }).catch(() => null))?.data;
        if (here) put(id, here);
      }
    }),
  ).then(() => off.length && paint());
  // Second-guess lanes for flex picks, and synergy data for teammates
  await Promise.all(
    sides.flatMap(s =>
      s.ids.flatMap((id, i) =>
        s.lanes
          .filter(l => s.base[i].data && s.P[i][l] >= 0.2 && !s.extra[i][l])
          .map(l =>
            (s == en
              ? api('champion/' + M.champs[id].s, { lane: l }).then(r => r.data.enemy[lane])
              : api('team/' + M.champs[id].s, { lane: l, patch: S.patch || s.base[i].data.header.patch }).then(r => r.data.team[lane])
            ).then(
              a => {
                s.extra[i][l] = toMap(a);
                if (my == seq) paint();
              },
              () => {
                if (s == al) {
                  (s.miss ??= [])[i] = 1;
                  if (my == seq) paint();
                }
              },
            ),
          ),
      ),
    ),
  );
}
const r_flex = r => r.share >= 15 && r.share <= 70;
let qid = '',
  want = 0; // the pick whose build should be on screen; slower answers for earlier ones are dropped
/** Puts a champion in your pool. The My pool button then shows only those */
const star = id => {
  const on = S.pool.includes(id);
  return `<button class="star ${on ? 'on' : ''}" data-star="${id}" aria-pressed="${on}" title="${X('My pool is your own list of champions. The My pool button in a draft shows only those', 'Havuzum, senin şampiyon listen. Drafttaki Havuzum butonu sadece onları gösterir')}">${on ? '★ ' + X('In my pool', 'Havuzumda') : '☆ ' + X('Add to my pool', 'Havuzuma ekle')}</button>`;
};
const spell = (x, s = 38) => tipped(im(dd() + 'spell/' + M.spells[x]?.i + '.png', M.spells[x]?.n, s), 's', x);
const coreOf = I => (I.core ? I.core.set : [I.item1, I.item2, I.item3].filter(Boolean).map(x => x.id));
const letters = B => String(B.skillorder?.id || '').replace(/./g, c => 'QWER'[c - 1] || '');
/**
 * The build under the cards. src says what it is based on; mix has boots and later items for these enemies,
 * and base the general build, to mark what changed.
 */
function strip(id, D, { opp, src = '', mix, base, foes }) {
  const B = D.summary[S.mode] || D.summary.pick,
    I = B.items,
    s = B.runes.set,
    R = {};
  M.runes.forEach(t => t.slots.forEach(z => z.forEach(r => (R[r.id] = r))));
  const rn = (x, k) => (R[x] ? tipped(im(CI + R[x].i, R[x].n, k, 'rn'), 'r', x) : ''),
    isBoots = x => (base || D).boots.some(b => +b[0] == x),
    laterOf = (I, core) =>
      fitting(
        [...(I.item4 || []), ...(I.item5 || [])].map(x => x.id),
        core,
      ),
    core = coreOf(I).map(x => (mix?.boots && isBoots(x) ? mix.boots : x)),
    later = mix ? fitting(mix.later, core) : laterOf(I, core),
    B0 = base && (base.summary[S.mode] || base.summary.pick).items,
    usual = base ? [...coreOf(B0), ...laterOf(B0, coreOf(B0))] : null,
    fresh = usual ? [...core, ...later].filter(x => !usual.includes(x)) : [];
  const g = (t, b) => `<div><p>${t}</p><div class="ic">${b}</div></div>`;
  return (
    `<div class="row wrap sh">${face(id, 34)}<h2>${esc(nm(id))}</h2>${star(id)}${src ? `<span class="m src">${esc(src)}</span>` : ''}<a class="lnk end" href="${link(id, S.lane, opp)}">${opp ? X('Open matchup vs ', '') + esc(nm(opp)) + X('', ' eşleşmesini aç') : X('Open details', 'Ayrıntıları aç')}</a>${foes ? tabs({ 1: X('This draft', 'Bu draft'), 0: X('General', 'Genel') }, S.mix, 'mix') : ''}${tabs(MODE, S.mode, 'mode')}</div>` +
    g(
      X('Runes', 'Rünler'),
      s.pri.map((x, i) => rn(x, i ? 29 : 44)).join('') +
        '<span class="gap"></span>' +
        s.sec.map(x => rn(x, 29)).join('') +
        '<span class="gap"></span>' +
        s.mod.map(m => (MOD[m] ? im(CI + 'perk-images/StatMods/StatMods' + MOD[m][0] + 'Icon.png', MOD[m][1], 19, 'rn') : '')).join(''),
    ) +
    g(X('Spells', 'Büyüler'), B.sums.ids.map(x => spell(x)).join('')) +
    g(
      X('Items', 'Eşyalar'),
      I.start.setUnique
        .filter(x => x != 2003)
        .map(x => item(x, 30))
        .join('') +
        '<span class="gap"></span>' +
        core.map(x => (fresh.includes(x) ? `<span class="fresh">${item(x, 44)}</span>` : item(x, 44))).join('') +
        '<span class="gap"></span>' +
        later.map(x => (fresh.includes(x) ? `<span class="fresh">${item(x, 30)}</span>` : item(x, 30))).join(''),
    ) +
    g(
      X('Skills', 'Yetenekler'),
      `<span style="font-size:20px;line-height:46px" title="${X('First three levels:', 'İlk üç seviye:')} ${letters(B).slice(0, 3).split('').join(', ')}">${esc([...(B.skillpriority?.id || '')].join(' › '))}</span>`,
    )
  );
}
// Team damage split including the selected pick
function balance(a, me) {
  if (!a?.length || !me) return '';
  const s = [...a, me].reduce((q, d) => [q[0] + d.physical, q[1] + d.magic, q[2] + d.true], [0, 0, 0]),
    T = s[0] + s[1] + s[2],
    p = s.map(x => (x / T) * 100),
    w =
      p[0] > 75
        ? X('Too much AD, easy to stop with armor', 'Fazla AD, zırhla kolay durdurulur')
        : p[1] > 75
          ? X('Too much AP, easy to stop with magic resist', 'Fazla AP, büyü direnciyle kolay durdurulur')
          : '';
  return `<div style="flex-basis:100%"><p style="margin:0">${X('Team damage with this pick:', 'Takım hasarı bu pickle:')} <span style="color:var(--t)">${pc(p[0], 0)} AD, ${pc(p[1], 0)} AP, ${pc(p[2], 0)} ${X('true', 'gerçek')}</span>${w ? `. <span class="b">${w}</span>` : ''}</p></div>`;
}
const VS_GAMES = 1000; // fewer than this and a matchup build is mostly noise
/**
 * Loads and shows the build. "This draft" takes runes, skills and first items from the games against the lane opponent,
 * and boots and later items from the games against every enemy. "General" is the build against everyone.
 */
async function quick(id, { opp, ok, dmg, foes }) {
  want = id;
  const key = id + S.lane + S.mode + S.mix,
    show = (D, o, me) => {
      const box = $('#qb');
      if (!ok() || !box || want != id) return;
      box.innerHTML = strip(id, D, { opp, foes: foes.length, ...o }) + balance(dmg, me);
      qid = key;
    };
  try {
    const G = (await api('champion/' + M.champs[id].s, { lane: S.lane })).data,
      me = G.header.damage,
      general = X('General build', 'Genel build');
    if (!foes.length || !S.mix) return show(G, { src: general }, me);
    if (qid != key) show(G, { src: general }, me);
    const vs = await Promise.all(
        foes.map(([f, l]) =>
          api('champion/' + M.champs[id].s + '/' + M.champs[f].s, { lane: S.lane, vslane: f == opp ? S.lane : l }).then(
            r => r.data,
            () => null,
          ),
        ),
      ),
      D = vs[foes.findIndex(x => x[0] == opp)],
      own = D?.summary?.[S.mode] && D.header.n >= VS_GAMES,
      mix = mixBuild(
        G,
        vs.filter(x => x?.items && x.boots),
        S.mode == 'win',
      );
    const runes = own ? X(`Runes against ${nm(opp)}`, `Rünler ${nm(opp)} karşısında`) : X('General runes', 'Rünler genel'),
      items = mix
        ? foes.length == 1
          ? X(`items against ${nm(foes[0][0])}`, `eşyalar ${nm(foes[0][0])} karşısında`)
          : X(`items against ${mix.n} of ${foes.length} enemies`, `eşyalar ${foes.length} rakibin ${mix.n} tanesine göre`)
        : X('general items', 'eşyalar genel');
    show(
      own ? D : G,
      {
        src:
          own && mix && foes.length == 1
            ? X(`Build against ${nm(opp)}`, `${nm(opp)} karşısındaki build`)
            : own || mix
              ? runes + ', ' + items
              : general,
        mix,
        base: G,
      },
      me,
    );
  } catch (e) {
    const q = $('#qb');
    if (ok() && q && want == id) q.innerHTML = `<p class="m">${X('Could not load the build:', 'Build alınamadı:')} ${esc(e.message)}</p>`;
  }
}

/** One line on what each draft mode is for */
const modeHelp = k =>
  ({
    solo: X(
      'For your own ranked game. Pick your lane, then type both teams as they lock in. The best answers move to the front.',
      'Kendi dereceli maçın için. Koridorunu seç, iki takım kilitledikçe yaz. En iyi cevaplar öne gelir.',
    ),
    comp: X(
      'For a five-stack: Flex, Clash or scrims. It also has ban suggestions, Fearless series, and what pros really pick.',
      'Beş kişilik takım için: Flex, Clash ya da scrim. Fazladan ban önerileri, Fearless seri ve proların gerçekten ne seçtiği var.',
    ),
    teams: X(
      'Everyone has picked? Type both teams and see who is ahead, where, and what each side is missing.',
      'Herkes seçti mi? İki takımı yaz; kim önde, nerede önde ve kimde ne eksik gör.',
    ),
    prac: X(
      'Try a draft before the game. You play both teams through all 20 picks and bans and see what each side is missing.',
      'Maçtan önce draft dene. İki takımın 20 pick ve banını sen oynarsın, kimde ne eksik görürsün.',
    ),
  })[k];

// The ban row scrolls sideways with the mouse wheel, and gives the wheel back to the page at either end
document.addEventListener(
  'wheel',
  e => {
    const d = e.target.closest?.('.banrow > div');
    if (!d || !e.deltaY || e.ctrlKey || e.deltaX) return;
    const x = d.scrollLeft;
    d.scrollLeft += e.deltaY;
    if (d.scrollLeft != x) e.preventDefault();
  },
  { passive: false },
);
