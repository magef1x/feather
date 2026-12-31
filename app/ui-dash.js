// Detailed player pieces shared by the home page and profiles, and the leaderboard
const POS = {
  TOP: 'top',
  JUNGLE: 'jungle',
  MID: 'middle',
  MIDDLE: 'middle',
  ADC: 'bottom',
  BOTTOM: 'bottom',
  SUPPORT: 'support',
  UTILITY: 'support',
};
const isSolo = g => /SOLO/.test(g.game_type),
  counted = G => G.filter(g => /WIN|LOSE/.test(g.p.stats.result)),
  endOf = g => +new Date(g.created_at), // OP.GG dates a game by its end
  avg = L => L.reduce((a, b) => a + b, 0) / (L.length || 1);
const teamKills = g => g.teams?.find(t => t.key == g.p.team_key)?.game_stat?.champion_kill || 0;

/**
 * Whether the rank was reset between two LP points: a drop no games could cause, or one into Iron after the season ended.
 * Such a drop is not lost LP, so it is neither drawn nor counted.
 */
const wasReset = (from, to, t) =>
  from - to >= 800 || (from - to >= 150 && to < 400 && t >= +new Date(SEASON_END[0], SEASON_END[1], SEASON_END[2]));
/** LP for each game: Map of game id to { d, n }. OP.GG only knows the LP at the times it looked, so games between two looks share one number. */
function lpByGame(who, D, G) {
  const at = new Map();
  for (const x of D.lp_histories || []) at.set(+new Date(x.created_at), lpValue(x.tier_info));
  for (const x of S.lp[pk(who)] || []) if (x.u) at.set(x.t, x.v);
  const now = lpValue((D.league_stats || []).find(x => /SOLO/.test(x.game_type))?.tier_info);
  if (D.updated_at && now != null) at.set(+new Date(D.updated_at), now);
  const P = [...at].filter(x => x[1] != null).sort((a, b) => a[0] - b[0]),
    from = Math.min(...G.map(endOf)),
    out = new Map();
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]];
    // Games older than the loaded list could be missing from the count
    if (a[0] < from || wasReset(a[1], b[1], b[0])) continue;
    const L = counted(G)
        .filter(g => isSolo(g) && endOf(g) > a[0] && endOf(g) <= b[0])
        .sort((x, y) => endOf(y) - endOf(x)),
      d = b[1] - a[1];
    if (!L.length || (L.length == 1 && d * (L[0].p.stats.result == 'WIN' ? 1 : -1) < 0)) continue;
    out.set(L[0].id, { d, n: L.length, ids: L.map(g => g.id) });
  }
  return out;
}
/** LP over one day, only when every ranked game of that day is counted */
const lpDay = (lp, G) => {
  const ids = counted(G)
      .filter(isSolo)
      .map(g => g.id),
    L = [...lp.values()].filter(x => x.ids.every(i => ids.includes(i)));
  return ids.length && L.reduce((a, x) => a + x.n, 0) == ids.length ? L.reduce((a, x) => a + x.d, 0) : null;
};
/** Spells and runes of one game, as a small square */
const kit = p => {
  const rune = M.runes.flatMap(t => t.slots.flat()).find(r => r.id == p.rune?.primary_rune_id),
    tree = M.runes.find(t => t.id == p.rune?.secondary_page_id),
    sp = (p.spells || []).filter(x => M.spells[x]);
  return `<span class="kit">${sp[0] ? spell(sp[0], 22) : '<i></i>'}${rune ? tipped(im(CI + rune.i, rune.n, 22), 'r', rune.id) : '<i></i>'}${sp[1] ? spell(sp[1], 22) : '<i></i>'}${tree ? im(CI + tree.i, tree.n, 22) : '<i></i>'}</span>`;
};
/** LP gained in the last 7 and 30 days, or since the first point Feather knows */
const lpSpans = P => {
  if (P.length < 2) return '';
  const now = P.at(-1).v,
    span = days => {
      const b = P.filter(x => x.t <= Date.now() - days * 864e5).at(-1);
      return b && [X(`Last ${days} days`, `Son ${days} gün`), now - b.v];
    },
    L = [span(7), span(30)].filter(Boolean),
    day = t => new Date(t).toLocaleDateString(TR ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' });
  if (!L.length) L.push([X(`Since ${day(P[0].t)}`, `${day(P[0].t)} gününden beri`), now - P[0].v]);
  return `<p class="lps"><b>LP</b>${L.map(([t, v]) => `<span class="m">${t} <b class="${cl(v)}">${sg(v, 0)}</b></span>`).join('')}</p>`;
};
const lpTag = x => (x?.n == 1 ? `<b class="lpd ${cl(x.d)}">${sg(x.d, 0)} LP</b>` : '');
const lpGroup = x =>
  x?.n > 1 ? `<p class="lpg"><b class="${cl(x.d)}">${sg(x.d, 0)} LP</b> ${X(`over ${x.n} ranked games`, `${x.n} dereceli maçta`)}</p>` : '';

const spark = (L, up) => {
  const lo = Math.min(...L),
    hi = Math.max(...L),
    y = v => 29 - ((v - lo) / (hi - lo || 1)) * 24;
  return `<svg class="sp" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><polyline points="${L.map((v, i) => `${(i / (L.length - 1 || 1)) * 100},${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--${up ? 'good' : 'bad'})" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
};
/** Six numbers of the last five games, each with its trend against the whole list */
function statTiles(G, all) {
  const fit = X => counted(X).filter(g => g.game_length_second > 300 && !/ARENA/.test(g.game_type)),
    L = fit(G).reverse(),
    A = all ? fit(all) : L;
  if (L.length < (all ? 3 : 6)) return '';
  const min = g => g.game_length_second / 60,
    T = [
      ['KDA', g => kda(g.p.stats), 1, v => f(v)],
      [
        X('Kill participation', 'Skora katılım'),
        g => (teamKills(g) ? ((g.p.stats.kill + g.p.stats.assist) / teamKills(g)) * 100 : 0),
        1,
        v => pc(v, 0),
      ],
      [X('CS per min', 'CS/dk'), g => ((g.p.stats.minion_kill || 0) + (g.p.stats.neutral_minion_kill || 0)) / min(g), 1, v => f(v)],
      [X('Damage per min', 'Hasar/dk'), g => (g.p.stats.total_damage_dealt_to_champions || 0) / min(g), 1, v => f(v, 0)],
      [X('Gold per min', 'Altın/dk'), g => (g.p.stats.gold_earned || 0) / min(g), 1, v => f(v, 0)],
      [X('Deaths', 'Ölüm'), g => g.p.stats.death, -1, v => f(v)],
    ];
  return `<div class="tiles">${T.map(([t, of, good, show]) => {
    const V = L.map(of),
      a = avg(A.map(of)),
      r = avg(all ? V : V.slice(-5)),
      up = (r - a) * good >= 0;
    return `<div class="tile"><small>${t}</small><b>${show(r)}</b><span class="${up ? 'g' : 'b'}">${r >= a ? '▲' : '▼'} ${show(Math.abs(r - a))}</span>${spark(V, up)}</div>`;
  }).join('')}</div>`;
}
const tilesNote = () => X('Last 5 games against your last 20', 'Son 5 maç, son 20 maçınla karşılaştırılıyor');

const nth = n => (TR ? n + '.' : n + (['th', 'st', 'nd', 'rd'][n] || 'th'));
/** OP.GG's score for a game, 0 to 10, drawn as a ring */
const ring = s => {
  if (!s.op_score && !s.op_score_rank) return '<span></span>';
  const v = s.op_score,
    c = s.op_score_rank == 1 ? 'mix' : v >= 6 ? 'good' : v >= 4 ? 'm' : 'bad';
  return `<span class="ring" style="--p:${v * 10};--c:var(--${c})" title="${X('OP.GG score', 'OP.GG puanı')} ${f(v)}, ${s.op_score_rank}/10"><b>${f(v)}${s.op_score_rank ? `<small>${nth(s.op_score_rank)}</small>` : ''}</b></span>`;
};
const SEASON = {
  31: 'S2025',
  29: 'S2024 S3',
  27: 'S2024 S2',
  25: 'S2024 S1',
  23: 'S2023 S2',
  21: 'S2023 S1',
  19: 'S2022',
  17: 'S2021',
  15: 'S2020',
  13: 'S9',
  11: 'S8',
};
const rankLP = t => `<span style="color:${RC[t.tier]}">${rk(t)}</span>${t.lp == null ? '' : ` <span class="m">${kn(t.lp)} LP</span>`}`;
/** How old the rank is. OP.GG keeps adding games after it last read the rank, so count the ones the rank does not know yet */
function rankAge(D) {
  if (!D.updated_at) return '';
  const later = playable(D).filter(
      g => /SOLO/.test(g.game_type) && /WIN|LOSE/.test(g.p.stats.result) && new Date(g.created_at) > new Date(D.updated_at),
    ),
    n = later.length,
    w = later.filter(g => g.p.stats.result == 'WIN').length;
  if (!n) return `<small>${X('Updated', 'Güncellendi:')} ${ago(D.updated_at)}</small>`;
  return `<small class="old" title="${X('OP.GG has these games but has not read the rank again yet. The LP and the wins above are from before them', 'OP.GG bu maçları almış ama rankı henüz yeniden okumamış. Yukarıdaki LP ve galibiyetler bu maçlardan önceki hâli')}">${X(`Rank from ${ago(D.updated_at)}`, `Rank ${ago(D.updated_at)} alındı`)}<br>${X(`${n} ${n == 1 ? 'game' : 'games'} since: ${w} W ${n - w} L`, `Sonrasında ${n} maç: ${w} G ${n - w} M`)}</small>`;
}
/** Highest rank this season, and how old the rank is */
const peak = (x, D) => {
  const t = /SOLO/.test(x.game_type) && D?.current_season_high_tiers?.rank_entries?.find(y => y.game_type == x.game_type)?.high_rank_info;
  return t?.tier ? `<p class="pkr"><span class="m">${X('Peak', 'En yüksek')}</span> ${rankLP(t)}${rankAge(D)}</p>` : '';
};
const seasons = D => {
  const L = (D.previous_seasons || []).filter(x => x.tier_info?.tier),
    high = id =>
      (D.previous_season_tiers || []).find(x => x.season_id == id)?.rank_entries?.find(x => /SOLO/.test(x.game_type))?.high_rank_info;
  return L.length
    ? `<div class="panel"><p class="lab">${X('Past seasons', 'Geçmiş sezonlar')}</p><div class="ssn">${L.map(x => {
        const h = high(x.season_id);
        return `<div><span class="m">${SEASON[x.season_id] || 'S' + x.season_id}</span>${emblem(x.tier_info.tier, 26)}<span>${rankLP(x.tier_info)}${h?.tier && lpValue(h) > lpValue(x.tier_info) ? `<small>${X('Peak', 'En yüksek')} ${rk(h)}${h.lp == null ? '' : `, ${kn(h.lp)} LP`}</small>` : ''}</span></div>`;
      }).join('')}</div></div>`
    : '';
};
const rankCard = (x, D) => {
  const t = x.tier_info,
    n = (x.win || 0) + (x.lose || 0);
  if (!t?.tier)
    return `<div class="panel rank"><p class="lab" style="margin-bottom:2px">${Q(x.game_type)}</p><b class="m">${rk()}</b></div>`;
  const top = /MASTER|CHALL/.test(t.tier);
  return `<div class="panel rank rc" style="--c:${RC[t.tier]}"><img class="em-big" src="/ranks/${t.tier.toLowerCase()}.png" alt=""><p class="lab" style="margin-bottom:2px">${Q(x.game_type)}</p><b class="rn-t">${rk(t)}</b><p class="lpx"><b>${t.lp ?? 0} LP</b> <span class="m">${x.win} ${X('W', 'G')} ${x.lose} ${X('L', 'M')}</span> <span class="${cl(wp(x.win, n) - 50)}">${pc(wp(x.win, n), 0)}</span></p>${top ? '' : `<div class="prog" title="${X('LP to the next division', 'Sonraki kümeye LP')}: ${Math.max(0, 100 - (t.lp || 0))}"><i style="width:${Math.min(100, t.lp || 0)}%"></i></div>`}${peak(x, D)}</div>`;
};
const roles = (G, on = null) => {
  const R = {};
  for (const g of counted(G)) {
    const l = POS[g.p.position];
    if (!l || /ARAM|ARENA/.test(g.game_type)) continue;
    R[l] ??= { n: 0, w: 0 };
    R[l].n++;
    R[l].w += g.p.stats.result == 'WIN';
  }
  return Object.keys(R).length
    ? `<div class="roles">${LS.map(l => {
        const r = R[l];
        const tag = on != null && r ? `button data-rl="${on == l ? '' : l}" aria-pressed="${on == l}"` : 'div';
        return `<${tag} class="${r ? (on == l ? 'on' : '') : 'no'}" title="${LN[l]}">${laneIcon(l)}<b class="${r ? cl(wp(r.w, r.n) - 50) : ''}">${r ? pc(wp(r.w, r.n), 0) : '–'}</b><small>${r ? (on == null ? `${r.n} ${X(r.n == 1 ? 'game' : 'games', 'maç')}` : r.n) : ''}</small></${tag.split(' ')[0]}>`;
      }).join('')}</div>`
    : '';
};
const champCards = C =>
  `<div class="cc">${C.slice(0, 3)
    .map(
      c =>
        `<a href="${link(c.id)}">${art(c.id, 'loading', skinOf(c.id))}<span><b>${esc(nm(c.id))}</b><i class="${cl(wp(c.win, c.play) - 50)}">${pc(wp(c.win, c.play), 0)}</i><small>${c.play} ${X(c.play == 1 ? 'game' : 'games', 'maç')}, ${f(kda(c))} KDA</small></span></a>`,
    )
    .join('')}</div>`;
const miniGame = (g, lp) => {
  const s = g.p.stats,
    r = s.result == 'WIN' ? 'w' : s.result == 'LOSE' ? 'l' : '';
  return `<a class="mg ${r}" href="${esc(plink(S.main))}">${face(g.p.champion_id, 40)}<span><b>${s.kill}/<i>${s.death}</i>/${s.assist}</b><small>${f(kda(s))} KDA</small></span><span>${lpTag(lp) || `<b>${g.noted ? newTag() : ''}${r == 'w' ? X('Win', 'Galibiyet') : r ? X('Loss', 'Mağlubiyet') : g.noted ? X('Finished', 'Bitti') : 'Remake'}</b>`}<small>${Q(g.game_type).replace('/Duo', '')}, ${ago(g.created_at)}</small></span>${ring(s)}</a>`;
};

// ---------- home with an account ----------
function dashboard(me, D) {
  const G = playable(D);
  // What is on screen now, so a newer game can be told apart later
  if (G[0]) newest.set(pk(me), +new Date(G[0].created_at));
  const P = lpPoints(me, D),
    lp = lpByGame(me, D, G),
    C = (D.most_champions?.champion_stats || []).filter(c => M.champs[c.id]),
    solo = (D.league_stats || []).find(x => /SOLO/.test(x.game_type)),
    noted = justPlayed(me, G),
    today = G.filter(g => dayKey(g.created_at) == dayKey(Date.now())),
    a = gameSum([...today, ...noted.filter(g => dayKey(g.created_at) == dayKey(Date.now()))]),
    d = lpDay(lp, today),
    h = Math.floor(a.sec / 3600),
    mi = Math.round((a.sec % 3600) / 60),
    others = [...S.favs, ...S.recent.filter(x => !S.favs.some(y => pk(y) == pk(x)))]
      .filter(x => pk(x) != pk(me))
      .slice(0, Math.max(3, Math.min(5, S.favs.length)));
  return `<div class="dash"><div>
 <div class="panel ban">${C[0] ? `<div class="bart">${art(C[0].id, 'splash')}</div>` : ''}<div class="bh"><a href="${esc(plink(me))}"><span class="pic">${icon(me.icon, 78)}<em>${D.level ?? ''}</em></span></a><div><h1><a href="${esc(plink(me))}">${esc(me.name)}</a><span class="m">#${esc(me.tag)}</span></h1><p>${flag(me.region, 20)} ${me.region.toUpperCase()}${D.ladder_rank?.rank ? `, ${X('ladder', 'sıralama')} #${kn(D.ladder_rank.rank)}` : ''}</p></div>
 <div class="tdy">${a.n ? `<div><b class="${cl(a.w * 2 - a.n)}">${a.w}${X('W', 'G')} ${a.n - a.w}${X('L', 'M')}</b><small>${X('today', 'bugün')}</small></div>${d ? `<div><b class="${cl(d)}">${sg(d, 0)} LP</b><small>${X('today', 'bugün')}</small></div>` : ''}<div><b>${(h ? h + X('h ', 'sa ') : '') + mi + X('m', 'dk')}</b><small>${X('played', 'oynandı')}</small></div>` : `<div><small>${X('No games today yet', 'Bugün henüz maç yok')}</small></div>`}</div></div>
 ${statTiles(G)}${G.length > 5 ? `<p class="note">${tilesNote()}</p>` : ''}</div>
 ${P.length > 1 ? `<div class="panel lpp">${lpSpans(P)}${lpChart(P)}</div>` : ''}
 <div class="two"><div class="panel" id="lbx"></div><div class="panel">${C.length ? `<h2>${X('Your champions', 'Şampiyonların')}</h2>${champCards(C)}` : ''}${roles(G)}</div></div>
 </div><div>${solo ? rankCard(solo, D) : ''}
 <div class="mgs">${noted.map(g => miniGame(g)).join('')}${G.slice(0, Math.max(5, 10 - noted.length))
   .map(g => miniGame(g, lp.get(g.id)))
   .join('')}<a class="btn" href="${esc(plink(me))}">${X('All games', 'Tüm maçlar')}</a></div>
 ${others.length ? `<div class="panel"><h2>${X('Players', 'Oyuncular')}</h2>${others.map(p => `<a class="pr-l" href="${esc(plink(p))}">${icon(p.icon, 30)}<span class="nm">${esc(p.name)}</span>${S.favs.some(y => pk(y) == pk(p)) ? '<span class="m">★</span>' : ''}<span class="m">${p.region.toUpperCase()}</span></a>`).join('')}</div>` : ''}</div></div>`;
}

// ---------- professional players ----------
/** Name and team of a pro, in one small tag */
const proTag = x =>
  x
    ? `<em class="pro" title="${esc([x.nick, x.full, LN[POS[x.pos]]].filter(Boolean).join(', '))}">${x.logo ? `<img src="${esc(x.logo)}" width="16" height="16" alt="">` : ''}${x.team ? esc(x.team) + ' ' : ''}${esc(x.nick)}</em>`
    : '';
/** Shown in place of a name the player chose to hide */
const anonTag = () =>
  `<em class="pro anon" title="${X('This player hides their name', 'Bu oyuncu adını gizliyor')}"><svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M3 3l14 14M8.2 4.6A8 8 0 0 1 18 10a9 9 0 0 1-2 2.900M12 15.200A8 8 0 0 1 2 10a9 9 0 0 1 3-3.700M8.500 8.500a2.200 2.200 0 0 0 3 3"/></svg>${X('Streamer mode', 'Yayıncı modu')}</em>`;
const pros = new Map();
const proSlot = u => {
  const k = pk(u);
  return pros.has(k)
    ? proTag(pros.get(k)) || '<em class="pro">PRO</em>'
    : `<em class="pro" data-who="${esc(JSON.stringify([u.region, u.name, u.tag]))}">PRO</em>`;
};
/** The leaderboard only marks who is a pro, so ask for each name, a few at a time */
async function namePros() {
  const todo = [...document.querySelectorAll('[data-who]')];
  todo.forEach(e => (e.who = JSON.parse(e.dataset.who)));
  todo.forEach(e => delete e.dataset.who);
  const work = async () => {
    for (let e; (e = todo.shift());) {
      if (!e.isConnected) continue;
      const [region, name, tag] = e.who,
        D = await ask('player', { region, name, tag, light: 1 }).catch(() => null);
      if (!D) continue;
      pros.set(pk({ region, name, tag }), D.data.pro);
      if (D.data.pro && e.isConnected) e.outerHTML = proTag(D.data.pro);
    }
  };
  await Promise.all([work(), work(), work()]);
}

// ---------- leaderboard ----------
/** The end of the ranked season as Riot announced it: 23:59 on this day, on each server's own clock. Update once a season */
const SEASON_END = [2027, 0, 6];
/** A small note with the days left. Gone once the day is over */
function seasonEnd(now = new Date()) {
  const [y, m, d] = SEASON_END,
    left = Math.round((new Date(y, m, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  if (left < 0 || left > 45) return '';
  const day = new Date(y, m, d).toLocaleDateString(TR ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long' });
  return `<span class="send" title="${X(`${day}, 23:59 server time`, `${day}, sunucu saatiyle 23:59`)}">${
    left
      ? X(`Season ends in <b>${left} ${left == 1 ? 'day' : 'days'}</b>`, `Sezonun bitmesine <b>${left} gün</b>`)
      : X('Season ends <b>today</b>', 'Sezon <b>bugün</b> bitiyor')
  }</span>`;
}
const lbRegion = () => (TAG[S.lb] ? S.lb : S.preg);
const cuts = c =>
  c
    ? `<div class="cuts">${[
        ['CHALLENGER', c.challenger],
        ['GRANDMASTER', c.grandmaster],
      ]
        .filter(x => x[1])
        .map(
          ([t, v]) =>
            `<div style="--c:${RC[t]}" title="${X('LP needed today', 'Bugün gereken LP')}">${emblem(t, 40)}<span><small>${rk({ tier: t })}</small><b>${kn(v.lp)} LP</b></span></div>`,
        )
        .join('')}</div>`
    : '';
const lbRow = (p, r, full) =>
  `<a class="lb" href="${esc(plink({ region: r, name: p.name, tag: p.tag }))}"><span class="no">${p.rank}</span>${icon(p.icon, full ? 38 : 34)}<span class="nm"><b>${esc(p.name)}</b>${p.pro ? proSlot({ region: r, name: p.name, tag: p.tag }) : ''}<small>#${esc(p.tag)}</small></span><span class="lbt" style="color:${RC[p.tier]}">${emblem(p.tier, 28)}<b>${kn(p.lp)} LP</b></span>${
    full
      ? `<span class="ic">${p.champs
          .map(champByName)
          .filter(Boolean)
          .slice(0, 3)
          .map(id => face(id, 32))
          .join(
            '',
          )}</span><span class="wl"><span class="bar"><i style="width:${wp(p.win, p.win + p.lose)}%"></i></span><small>${p.win} ${X('W', 'G')} ${p.lose} ${X('L', 'M')}</small></span>`
      : ''
  }<b class="wr ${cl(wp(p.win, p.win + p.lose) - 50)}">${pc(wp(p.win, p.win + p.lose), 0)}</b></a>`;
async function ladderBox() {
  const box = $('#lbx'),
    r = lbRegion();
  if (!box) return;
  const quick = [...new Set(['euw', 'kr', 'na', S.main?.region || S.preg, r])].slice(-4),
    head = `<div class="row wrap"><h2>${X('Leaderboard', 'Sıralama')}</h2>${seasonEnd()}<a class="lnk end" href="#/ladder">${X('See all', 'Tümünü gör')}</a></div>${tabs(Object.fromEntries((quick.includes(r) ? quick : [...quick.slice(1), r]).map(k => [k, flag(k, 20) + k.toUpperCase()])), r, 'lb')}`;
  box.innerHTML = head + loader();
  try {
    const { data } = await ask('ladder/' + r + '/1');
    if (!box.isConnected || r != lbRegion()) return;
    box.innerHTML =
      head +
      data.players
        .slice(0, 5)
        .map(p => lbRow(p, r))
        .join('') +
      cuts(data.cut);
    namePros();
  } catch (e) {
    if (box.isConnected) box.innerHTML = head + `<p class="m" style="margin-top:14px">${esc(e.message)}</p>`;
  }
}
let lbPage = 1;
async function ladderView(my, more) {
  const r = lbRegion();
  lbPage = more ? lbPage + 1 : 1;
  const { data } = await ask(`ladder/${r}/${lbPage}`);
  if (my != seq) return;
  const rows = data.players.map(p => lbRow(p, r, true)).join('');
  if (more) $('#lbl').insertAdjacentHTML('beforeend', rows);
  else
    app.innerHTML = `<div class="row wrap" style="margin:14px 0"><h1 style="font-size:34px">${X('Leaderboard', 'Sıralama')}</h1><span class="m">${REGION_NAMES()[r]}, Solo/Duo</span>${seasonEnd()}<div class="end">${cuts(data.cut)}</div></div>${tabs(Object.fromEntries(Object.keys(TAG).map(k => [k, flag(k, 20) + k.toUpperCase()])), r, 'lb')}<div class="panel full" id="lbl">${rows}</div><button class="btn" id="lbm" data-lbmore style="width:100%;margin-top:10px">${X('Show more', 'Daha fazla göster')}</button><p class="note">${X('The LP needed for Challenger and Grandmaster changes every day.', 'Challenger ve Grandmaster sınırı her gün değişir.')}</p>`;
  namePros();
  $('#lbm').hidden = data.players.length < 100 || lbPage >= 10;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (b?.dataset.lb) {
    S.lb = b.dataset.lb;
    save();
    route().a[0] == 'ladder' ? render() : ladderBox();
  } else if (b && 'lbmore' in b.dataset) {
    b.disabled = true;
    try {
      await ladderView(seq, true);
    } catch {
      lbPage--;
    }
    b.disabled = false;
  }
});

// ---------- profile: one lane at a time, and who you play with ----------
let laneF = '',
  champF = null; // { who, id }: one champion on one profile
const inChamp = g => !champF || g.p.champion_id == champF.id;
const inLane = g => !laneF || (POS[g.p.position] == laneF && !/ARAM|ARENA/.test(g.game_type));
/** Teammates seen in at least two of these games. Opens every game once, so it only runs when asked. */
async function duos(who, G, step) {
  const seen = new Map(),
    q = counted(G),
    todo = [...q];
  let done = 0;
  const work = async () => {
    for (let g; (g = todo.shift());) {
      const d = await ask('game', { region: who.region, id: g.id, at: g.created_at }).catch(() => null);
      step(++done, q.length);
      const id = p => ({ region: who.region, name: p.summoner?.game_name || '', tag: p.summoner?.tagline || '' }),
        team = d?.data.teams?.find(t => t.participants?.some(p => pk(id(p)) == pk(who)));
      for (const p of team?.participants || []) {
        const u = id(p);
        if (!u.name || pk(u) == pk(who)) continue;
        const x = seen.get(pk(u)) || { u, n: 0, w: 0, c: {} };
        x.n++;
        x.w += g.p.stats.result == 'WIN';
        x.c[p.champion_id] = (x.c[p.champion_id] || 0) + 1;
        seen.set(pk(u), x);
      }
    }
  };
  await Promise.all([work(), work(), work()]);
  return [...seen.values()].filter(x => x.n > 1).sort((a, b) => b.n - a.n || b.w - a.w);
}
const duoKeep = new Map();
const duoList = L =>
  L.length
    ? L.slice(0, 6)
        .map(
          x =>
            `<a class="pl" href="${esc(plink(x.u))}">${face(Object.entries(x.c).sort((a, b) => b[1] - a[1])[0][0], 30)}<span class="nm">${esc(x.u.name)}<small>#${esc(x.u.tag)}</small></span><span><span class="${cl(wp(x.w, x.n) - 50)}">${pc(wp(x.w, x.n), 0)}</span><small>${x.n} ${X('games', 'maç')}</small></span></a>`,
        )
        .join('')
    : `<p class="m">${X('Nobody twice in the last 20 games.', 'Son 20 maçta iki kez aynı kişi yok.')}</p>`;
const duoPanel = (who, G) =>
  counted(G).length
    ? `<div class="panel" id="duo"><p class="lab">${X('Played with', 'Birlikte oynadıkları')}</p>${duoKeep.has(pk(who)) ? duoList(duoKeep.get(pk(who))) : `<button class="btn" style="width:100%" data-duo>${X('Find duos', 'Duoları bul')}</button>`}</div>`
    : '';
document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (b && 'rl' in b.dataset) {
    laneF = b.dataset.rl;
    champF = null;
    render();
  } else if (b && 'cf' in b.dataset) {
    champF = b.dataset.cf ? { who: pk(S.last), id: +b.dataset.cf } : null;
    laneF = '';
    render();
  } else if (b && 'duo' in b.dataset) {
    const who = S.last;
    b.disabled = true;
    const D = (await ask('player', { region: who.region, name: who.name, tag: who.tag })).data,
      L = await duos(who, playable(D), (i, n) => (b.textContent = `${i}/${n}`));
    duoKeep.set(pk(who), L);
    if (b.isConnected) $('#duo').lastElementChild.outerHTML = duoList(L);
  }
});
