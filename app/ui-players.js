// Search, home page and player profiles
const TAG = {
  euw: 'EUW',
  eune: 'EUNE',
  na: 'NA1',
  kr: 'KR1',
  tr: 'TR1',
  br: 'BR1',
  jp: 'JP1',
  lan: 'LAN',
  las: 'LAS',
  oce: 'OCE',
  ru: 'RU1',
  vn: 'VN2',
  tw: 'TW2',
  sg: 'SG2',
  me: 'ME1',
};
const pk = p => (p.region + p.name + '#' + p.tag).toLowerCase(),
  plink = p => `#/p/${p.region}/${encodeURIComponent(p.name)}/${encodeURIComponent(p.tag)}`;
const icon = (n, s) => `<img src="${dd()}profileicon/${+n || 29}.png" width="${s}" height="${s}" alt="" class="face">`;
function omni(inp, drop) {
  let l = [],
    i = 0;
  const go = x => {
    inp.value = '';
    inp.blur();
    drop.innerHTML = '';
    location.hash = x.c ? link(x.c) : plink(x);
  };
  const draw = () =>
    (drop.innerHTML = l
      .map(
        (x, k) =>
          `<button data-k="${k}" class="${k == i ? 'on' : ''}" tabindex="-1">${x.c ? `${face(x.c, 30)}${esc(nm(x.c))}<span class="m">${X('Champion', 'Şampiyon')}</span>` : `${icon(x.icon, 30)}<span class="nm">${esc(x.name)}<span class="m">#${esc(x.tag)}</span></span><span class="m">${x.region.toUpperCase()}</span>`}</button>`,
      )
      .join(''));
  const calc = () => {
    const v = inp.value.trim(),
      [n, t] = v.split('#').map(x => x.trim());
    i = 0;
    if (!v) l = [...S.favs, ...S.recent.filter(x => !S.favs.some(y => pk(y) == pk(x)))].slice(0, 6);
    else {
      const kn = [...S.favs, ...S.recent]
          .filter(
            (x, k, a) =>
              norm(x.name).startsWith(norm(n)) &&
              norm(n) &&
              a.findIndex(y => pk(y) == pk(x)) == k &&
              (!t || x.tag.toLowerCase().startsWith(t.toLowerCase())),
          )
          .slice(0, 3),
        p = { name: n, tag: t || TAG[S.preg], region: S.preg },
        c = v.includes('#')
          ? []
          : match(v)
              .slice(0, 4)
              .map(c => ({ c }));
      l = [...c, ...kn, ...(n.length > 1 && !kn.some(x => pk(x) == pk(p)) ? [p] : [])];
    }
    draw();
  };
  inp.oninput = inp.onfocus = calc;
  inp.onblur = () => (drop.innerHTML = '');
  drop.onmousedown = e => {
    const b = e.target.closest('button');
    if (b) {
      e.preventDefault();
      go(l[b.dataset.k]);
    }
  };
  inp.onkeydown = e => {
    if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
      e.preventDefault();
      i = (i + (e.key == 'ArrowDown' ? 1 : l.length - 1)) % (l.length || 1);
      draw();
    } else if (e.key == 'Enter' && l[i]) go(l[i]);
    else if (e.key == 'Escape') inp.blur();
  };
}
const regs = () =>
  Object.keys(TAG)
    .map(k => `<option value="${k}" ${k == S.preg ? 'selected' : ''}>${k.toUpperCase()}</option>`)
    .join('');
async function homeView(my) {
  if (S.main) {
    app.innerHTML = `<div id="mine">${loader()}</div><div class="lanes" id="hl"></div>`;
    myDay();
  } else {
    app.innerHTML = `<div class="home"><h1>${X('Who are you playing?', 'Bugün kimi oynuyorsun?')}</h1><div class="big"><div class="find"><input id="hq" autocomplete="off" spellcheck="false" placeholder="${X('Player#tag or champion', 'Oyuncu#etiket veya şampiyon')}" aria-label="${X('Search', 'Ara')}"><div class="drop" id="hd"></div></div>${regSelect()}</div>
 <div class="chips">${[...S.favs, ...S.recent.filter(x => !S.favs.some(y => pk(y) == pk(x)))]
   .slice(0, 6)
   .map(p => `<a href="${esc(plink(p))}">${icon(p.icon, 28)}${esc(p.name)}<span class="m">${p.region.toUpperCase()}</span></a>`)
   .join('')}</div>
 <div class="lanes" id="hl"></div></div>`;
    omni($('#hq'), $('#hd'));
    $('#hq').focus();
    $('#hd').innerHTML = '';
  }
  let r;
  try {
    r = await api('tierlist');
  } catch (e) {
    if (my == seq) $('#hl').outerHTML = fail(e);
    return;
  }
  if (my != seq || !$('#hl')) return;
  const R = r.data.rows;
  ambc(R.find(x => x.lane == S.lane && x.rank == 1)?.id || 103);
  $('#hl').innerHTML = LS.map(
    l =>
      `<div class="panel"><h2>${LN[l]}</h2>${R.filter(x => x.lane == l)
        .sort((a, b) => a.rank - b.rank || b.wr - a.wr)
        .slice(0, 4)
        .map(
          x =>
            `<a class="p" href="${link(x.id, l)}">${face(x.id, 36)}<span class="nm">${esc(nm(x.id))}</span>${badge(TN[x.tier] || '?')
              .replace('<em', '<span')
              .replace('</em', '</span')}</a>`,
        )
        .join('')}<button class="btn" style="width:100%" data-draft="${l}">${X('Draft', 'Draft')}</button></div>`,
  ).join('');
}
const RC = {
  IRON: '#9a8f8f',
  BRONZE: '#c58f6a',
  SILVER: '#b4c0cc',
  GOLD: '#f0c566',
  PLATINUM: '#6fd0cb',
  EMERALD: '#5fd996',
  DIAMOND: '#94b4ff',
  MASTER: '#cf93f5',
  GRANDMASTER: '#ff8b87',
  CHALLENGER: '#8fdcff',
};
const rk = t =>
  !t?.tier
    ? X('Unranked', 'Derecesiz')
    : t.tier[0] + t.tier.slice(1).toLowerCase() + (/MASTER|CHALL/.test(t.tier) || !t.division ? '' : ' ' + t.division);
const Q = t =>
  ({ SOLORANKED: 'Solo/Duo', FLEXRANKED: 'Flex', NORMAL: 'Normal', ARAM: 'ARAM', ARENA: 'Arena' })[t] ||
  String(t || '')
    .toLowerCase()
    .replace(/^./, c => c.toUpperCase());
const kda = s => (s.death ? (s.kill + s.assist) / s.death : s.kill + s.assist),
  wp = (w, n) => (n ? (w / n) * 100 : 0);
const ago = d => {
  const m = (Date.now() - new Date(d)) / 6e4,
    r = new Intl.RelativeTimeFormat(TR ? 'tr' : 'en', { numeric: 'always', style: 'short' });
  return m < 60
    ? r.format(-Math.max(1, Math.round(m)), 'minute')
    : m < 1440
      ? r.format(-Math.round(m / 60), 'hour')
      : r.format(-Math.round(m / 1440), 'day');
};
// ---------- my account ----------
const dayKey = d => new Date(d).toDateString();
const dayName = d => {
  const n = Math.round((new Date(dayKey(Date.now())) - new Date(dayKey(d))) / 864e5);
  return n == 0
    ? X('Today', 'Bugün')
    : n == 1
      ? X('Yesterday', 'Dün')
      : new Date(d).toLocaleDateString(TR ? 'tr-TR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
};
const TIERS_UP = Object.keys(RC);
const lpValue = t => {
  const i = TIERS_UP.indexOf(t?.tier);
  return i < 0 ? null : i >= 7 ? 2800 + (t.lp || 0) : i * 400 + (4 - (t.division || 4)) * 100 + (t.lp || 0);
};
// Master, Grandmaster and Challenger share one LP ladder and their cutoffs move every day,
// so each point keeps the rank the player really had at that moment
const apex = t => (TIERS_UP.indexOf(t?.tier) >= 7 ? t.tier : '');
// OP.GG keeps a few LP points. Feather adds one of its own each time it looks, so the chart gets finer as you play
function trackLP(who, D) {
  const v = lpValue((D.league_stats || []).find(x => /SOLO/.test(x.game_type))?.tier_info),
    t = +new Date(D.updated_at) || 0,
    k = pk(who),
    h = S.lp[k] || [];
  if (v != null && t && !h.some(x => x.u && x.t >= t))
    h.push({ t, v, u: 1, g: apex((D.league_stats || []).find(x => /SOLO/.test(x.game_type))?.tier_info) });
  // Only your own LP is kept
  S.lp = { [k]: h.slice(-400) };
  save();
}
const lpPoints = (who, D) => {
  const og = (D.lp_histories || []).map(x => ({ t: +new Date(x.created_at), v: lpValue(x.tier_info), g: apex(x.tier_info) })),
    solo = (D.league_stats || []).find(x => /SOLO/.test(x.game_type))?.tier_info,
    now = lpValue(solo),
    own = S.lp[pk(who)] || [],
    all = [...og, ...own, ...(now == null || own.length ? [] : [{ t: Date.now(), v: now, g: apex(solo) }])]
      .filter(x => x.v != null && x.t)
      .sort((a, b) => a.t - b.t);
  // A new season starts a new chart
  const start = all.findLastIndex((x, i) => i && wasReset(all[i - 1].v, x.v, x.t));
  if (start > 0) all.splice(0, start);
  return all.filter((x, i) => !i || i == all.length - 1 || x.v != all[i - 1].v);
};
const lpName = (v, g) => {
  if (v >= 2800) return `${g ? g[0] + g.slice(1).toLowerCase() + ' ' : ''}${(v - 2800).toLocaleString(TR ? 'tr' : 'en')} LP`;
  const i = Math.floor(v / 400),
    t = TIERS_UP[i];
  return `${t[0]}${t.slice(1).toLowerCase()} ${4 - Math.floor((v % 400) / 100)}, ${v % 100} LP`;
};
function lpChart(P) {
  if (P.length < 2)
    return `<p class="m">${X('The LP chart starts after your next ranked game.', 'LP grafiği bir sonraki dereceli maçından sonra başlar.')}</p>`;
  const W = 900,
    H = 210,
    lo = Math.floor((Math.min(...P.map(p => p.v)) - 20) / 100) * 100,
    hi = Math.ceil((Math.max(...P.map(p => p.v)) + 20) / 100) * 100,
    t0 = P[0].t,
    t1 = P.at(-1).t,
    x = t => 92 + ((t - t0) / (t1 - t0 || 1)) * (W - 112),
    y = v => 12 + (1 - (v - lo) / (hi - lo)) * (H - 46),
    step = (hi - lo) / 100 > 5 ? 200 : 100,
    lines = [];
  for (let v = lo; v <= hi; v += step) lines.push(v);
  const col = (v, g) => RC[g || TIERS_UP[Math.min(7, Math.max(0, Math.floor(v / 400)))]],
    day = t => new Date(t).toLocaleDateString(TR ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' });
  return `<div class="lpc" data-pts='${JSON.stringify(P.map(p => [Math.round(x(p.t)), Math.round(y(p.v)), p.v, p.t, p.g || '']))}'><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${X('LP over time', 'Zamana göre LP')}">${lines
    .map(v => `<line class="grid" x1="92" x2="${W}" y1="${y(v)}" y2="${y(v)}" vector-effect="non-scaling-stroke"/>`)
    .join('')}${P.slice(1)
    .map(
      (p, i) =>
        `<line x1="${x(P[i].t)}" y1="${y(P[i].v)}" x2="${x(p.t)}" y2="${y(p.v)}" stroke="${col(p.v, p.g)}" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`,
    )
    .join(
      '',
    )}</svg>${lines.map(v => `<em class="ax" style="top:${(y(v) / H) * 100}%">${v == 2800 ? 'Master' : v > 2800 ? lpName(v) : lpName(v).replace(/,.*/, '')}</em>`).join('')}<em class="ax dt" style="left:${(92 / W) * 100}%">${day(t0)}</em><em class="ax dt" style="right:0">${day(t1)}</em><i class="pt" style="left:${(x(t1) / W) * 100}%;top:${(y(P.at(-1).v) / H) * 100}%;background:${col(P.at(-1).v, P.at(-1).g)}"></i><div class="tip" hidden></div></div>`;
}
// Hovering the chart shows the nearest point
document.addEventListener('mousemove', e => {
  const c = e.target.closest?.('.lpc'),
    open = document.querySelector('.lpc .tip:not([hidden])');
  if (!c) {
    if (open) open.hidden = true;
    return;
  }
  const r = c.getBoundingClientRect(),
    P = JSON.parse(c.dataset.pts),
    px = ((e.clientX - r.left) / r.width) * 900,
    p = P.reduce((a, b) => (Math.abs(b[0] - px) < Math.abs(a[0] - px) ? b : a)),
    t = c.querySelector('.tip');
  t.hidden = false;
  t.style.left = Math.min(92, Math.max(12, (p[0] / 900) * 100)) + '%';
  t.style.top = (p[1] / 210) * 100 + '%';
  t.innerHTML = `${lpName(p[2], p[4])}<small>${new Date(p[3]).toLocaleString(TR ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>`;
});
const gameSum = L => {
  const a = { n: 0, w: 0, kill: 0, death: 0, assist: 0, cs: 0, sec: 0 };
  for (const g of L) {
    const s = g.p.stats;
    if (!/WIN|LOSE/.test(s.result)) continue;
    a.n++;
    a.w += s.result == 'WIN';
    a.kill += s.kill;
    a.death += s.death;
    a.assist += s.assist;
    a.cs += (s.minion_kill || 0) + (s.neutral_minion_kill || 0);
    a.sec += g.game_length_second;
  }
  return a;
};
const playable = D => {
  const mine = S.log.filter(o => o.who == ownKey({ name: D.game_name || '', tag: D.tagline || '' }));
  return (D.games || [])
    .map(g => {
      const p = g.participants?.[0];
      // Olymps names a champion where OP.GG gives its number
      return {
        ...g,
        p: g.part ? { ...p, champion_id: +Object.keys(M.champs).find(k => M.champs[k].i.toLowerCase() == p.champ.toLowerCase()) } : p,
      };
    })
    .filter(g => {
      const s = g.p?.stats;
      if (!g.part) return s;
      // A game Feather noted itself says more
      return g.p.champion_id && !mine.some(o => o.champ == g.p.champion_id && o.k == s.kill && o.d == s.death && o.a == s.assist);
    });
};
async function myDay() {
  const box = $('#mine'),
    me = S.main;
  try {
    const D = (await ask('player', { region: me.region, name: me.name, tag: me.tag })).data;
    if (S.main !== me || !box.isConnected) return;
    trackLP(me, D);
    box.innerHTML = dashboard(me, D);
    askedAt = Date.now();
    ladderBox();
  } catch (e) {
    if (box.isConnected)
      box.innerHTML = `<div class="panel day">${icon(me.icon, 56)}<span><b>${esc(me.name)}</b><small>${esc(e.message)}</small></span><button class="btn end" data-retry>${X('Try again', 'Yeniden dene')}</button></div>`;
  }
}

const partTag = () =>
  `<em class="new" title="${X('OP.GG does not have this game yet. Olymps does, without its time and items', 'OP.GG’de bu maç henüz yok. Olymps’ta var, ama saati ve eşyaları yazmıyor')}">Olymps</em>`;
const multi = s => {
  const n = { 3: 'Triple', 4: 'Quadra', 5: 'Penta' }[s.largest_multi_kill];
  return n ? ` <em class="mk">${n}</em>` : '';
};
/** One game in a list. lp is what it gave or took, when that is known */
function gameRow(g, lp) {
  const s = g.p.stats,
    win = s.result == 'WIN',
    los = s.result == 'LOSE',
    mn = g.game_length_second / 60,
    cs = (s.minion_kill || 0) + (s.neutral_minion_kill || 0),
    it = (g.p.items || []).filter(x => x && M.items[x]).slice(0, 7);
  const fixed = g.noted || g.part;
  return `<${fixed ? 'div' : 'button'} class="game ${win ? 'w' : los ? 'l' : ''}" style="--c:var(--${win ? 'good' : los ? 'bad' : 'm'})" ${fixed ? '' : `data-gid="${esc(g.id)}" data-at="${esc(g.created_at)}" aria-expanded="false"`}><span>${g.noted ? newTag() : g.part ? partTag() : lpTag(lp)}${Q(g.game_type)}<small>${g.part ? '' : ago(g.created_at)}</small></span>${face(g.p.champion_id, 48)}${kit(g.p)}<span><b>${s.kill}/${s.death}/${s.assist}</b><small>${f(kda(s), 2)} KDA</small></span><span class="cs">${f(cs / mn)} ${X('CS/min', 'CS/dk')}<small>${teamKills(g) ? pc(((s.kill + s.assist) / teamKills(g)) * 100, 0) : '–'} KP</small></span><span class="its">${it.map(x => item(x, 30)).join('')}${'<i></i>'.repeat(Math.max(0, 6 - it.length))}${multi(s)}</span>${ring(s)}<span style="text-align:right"><span class="${win ? 'g' : los ? 'b' : 'm'}">${win ? X('Win', 'Galibiyet') : los ? X('Loss', 'Mağlubiyet') : g.noted ? X('Finished', 'Bitti') : 'Remake'}</span><small>${g.part ? `${mn} ${X('min', 'dk')}` : `${Math.floor(mn)}:${String(Math.round(g.game_length_second % 60)).padStart(2, '0')}`}</small></span></${fixed ? 'div' : 'button'}>`;
}
/** What Refresh found. New games appear only after OP.GG has them, which can take hours */
const newest = new Map();
function refreshNote(who, D, all, asked) {
  const before = newest.get(pk(who)) || 0,
    times = all.map(g => +new Date(g.created_at)),
    last = Math.max(0, ...times),
    dated = Math.max(0, ...all.filter(g => !g.part).map(g => +new Date(g.created_at)));
  if (last) newest.set(pk(who), last);
  if (!asked) return '';
  if (D.riot == 'riot key')
    return X('Your Riot API key expired. Renew it in Settings', 'Riot API anahtarının süresi doldu. Ayarlardan yenile');
  if (D.gamesFailed) return X('Games could not be loaded', 'Maçlar alınamadı');
  const n = times.filter(t => t > before).length;
  return before && n
    ? X(`${n} new ${n == 1 ? 'game' : 'games'}`, `${n} yeni maç`)
    : last
      ? D.riot == 'ok'
        ? X('Up to date', 'Güncel')
        : X(`No newer games yet. Latest: ${ago(dated)}`, `Henüz daha yeni maç yok. Son maç: ${ago(dated)}`)
      : X('No recent games on OP.GG', 'OP.GG’de yakın zamanda maç yok');
}
async function playerView(my, region, name, tag, fresh) {
  region = (region || '').toLowerCase();
  if (!TAG[region]) region = 'euw';
  document.title = name + '#' + tag + ' – Feather';
  let D;
  try {
    const j = await ask('player', { region, name, tag, ...(fresh ? { fresh: 1 } : {}) });
    D = j.data;
  } catch (e) {
    if (my != seq) return;
    const gone = e.raw == 'Player not found';
    app.innerHTML = oops(
      gone ? X(`No player called ${name}#${tag}`, `${name}#${tag} diye biri yok`) : e.message,
      gone ? X('Check the tag, or look in another region.', 'Etiketi kontrol et ya da başka bölgeye bak.') : '',
      gone
        ? `<div class="tabs">${Object.keys(TAG)
            .filter(k => k != region)
            .map(
              k =>
                `<a href="${esc(plink({ region: k, name, tag: tag.toUpperCase() == TAG[region] ? TAG[k] : tag }))}">${flag(k, 20)}${k.toUpperCase()}</a>`,
            )
            .join('')}</div>`
        : undefined,
    );
    return;
  }
  if (my != seq) return;
  const ic = +(D.profile_image_url?.match(/(\d+)\.\w+$/) || [])[1] || 29,
    me = (S.last = { region, name: D.game_name || name, tag: D.tagline || tag, icon: ic });
  S.recent = [me, ...S.recent.filter(x => pk(x) != pk(me))].slice(0, 8);
  S.favs = S.favs.map(x => (pk(x) == pk(me) ? me : x));
  if (S.main && pk(S.main) == pk(me)) {
    S.main = me;
  }
  if (S.main && pk(S.main) == pk(me)) trackLP(me, D);
  const all = playable(D);
  // A lane chosen on another profile does not carry over
  if (laneF && !all.some(inLane)) laneF = '';
  if (champF && champF.who != pk(me)) champF = null;
  const G = all.filter(g => inLane(g) && inChamp(g)),
    part = laneF || champF,
    of = champF ? nm(champF.id) : LN[laneF],
    C = (D.most_champions?.champion_stats || []).filter(c => M.champs[c.id]),
    fav = S.favs.some(x => pk(x) == pk(me));
  if (C[0]) ambc(C[0].id);
  const L = (D.league_stats || []).filter(x => /SOLO|FLEX/.test(x.game_type)),
    done = G.filter(g => /WIN|LOSE/.test(g.p.stats.result)),
    w = done.filter(g => g.p.stats.result == 'WIN').length,
    sum = done.reduce(
      (a, g) => ({ kill: a.kill + g.p.stats.kill, death: a.death + g.p.stats.death, assist: a.assist + g.p.stats.assist }),
      { kill: 0, death: 0, assist: 0 },
    );
  if (ownOnPage()) askedAt = Date.now();
  const lpg = lpByGame(me, D, all),
    noted = justPlayed(me, all),
    said = noted.length ? '' : refreshNote(me, D, all, fresh);
  app.innerHTML = `<div class="who">${icon(ic, 96)}<div><h1>${esc(me.name)}<span class="m">#${esc(me.tag)}</span></h1>${D.pro ? `<p style="margin-top:5px">${proTag(D.pro)}</p>` : ''}<p class="m" style="margin-top:4px">${region.toUpperCase()}, ${X('level', 'seviye')} ${D.level ?? '?'}${D.ladder_rank?.rank ? `, ${X('ladder', 'sıralama')} #${kn(D.ladder_rank.rank)}` : ''}</p></div><div class="row end">${said ? `<span class="m" id="said" role="status">${esc(said)}</span>` : ''}<button class="btn ${S.main && pk(S.main) == pk(me) ? 'on' : ''}" data-main>${S.main && pk(S.main) == pk(me) ? X('My account', 'Benim hesabım') : X('This is me', 'Bu benim')}</button><button class="btn ${fav ? 'on' : ''}" data-fav="1">${fav ? '★ ' + X('Saved', 'Kayıtlı') : '☆ ' + X('Save', 'Kaydet')}</button><button class="btn" data-pfresh>${X('Refresh', 'Yenile')}</button></div></div>
 <div class="prof"><div>${L.map(x => rankCard(x, D)).join('')}${roles(all) ? `<div class="panel"><p class="lab">${X('Lanes, click one to see only its games', 'Koridorlar, tıkla sadece onu gör')}</p>${roles(all, laneF)}</div>` : ''}
 ${duoPanel(me, all)}
 ${seasons(D)}
 ${
   C.length
     ? `<div class="panel"><p class="lab">${X('Most played, click one to see its games', 'En çok oynadıkları, tıkla maçlarını gör')}</p>${C.slice(
         0,
         8,
       )
         .map(
           c =>
             `<button class="pl ${champF?.id == c.id ? 'on' : ''}" data-cf="${champF?.id == c.id ? '' : c.id}" aria-pressed="${champF?.id == c.id}">${face(c.id, 38)}<span class="nm">${esc(nm(c.id))}<small>${f(kda(c), 2)} KDA</small></span><span><span class="${cl(wp(c.win, c.play) - 50)}">${pc(wp(c.win, c.play), 0)}</span><small>${c.play} ${X(c.play == 1 ? 'game' : 'games', 'maç')}</small></span></button>`,
         )
         .join(
           '',
         )}<button class="btn" style="width:100%;margin-top:12px" data-usepool="${C.slice(0, 8).map(c => c.id)}">${X('Use these as my pool', 'Bunları havuzuma ekle')}</button></div>`
     : ''
 }</div>
 <div><div class="panel lpp">${lpSpans(lpPoints(me, D))}${lpChart(lpPoints(me, D))}</div>${done.length ? `<div class="panel"><div class="row wrap" style="gap:10px 34px"><h2>${part ? X(`${done.length} ${esc(of)} ${done.length == 1 ? 'game' : 'games'}`, `${esc(of)}, ${done.length} maç`) : X(done.length == 1 ? 'Last game' : `Last ${done.length} games`, `Son ${done.length} maç`)}</h2><span><b class="${cl(wp(w, done.length) - 50)}">${pc(wp(w, done.length), 0)}</b> <span class="m">${w} ${X('W', 'G')} ${done.length - w} ${X('L', 'M')}</span></span><span><b>${f(kda(sum), 2)}</b> <span class="m">KDA</span></span></div>${statTiles(G, part && all)}${part ? `<p class="note">${G.filter(g => !g.part).length > 2 ? X('These games against all recent games', 'Bu maçlar, tüm son maçlarla karşılaştırılıyor') : X('Trends need three games', 'Karşılaştırma için üç maç gerekir')}</p>` : done.length > 5 ? `<p class="note">${tilesNote()}</p>` : ''}</div>` : ''}
 ${champF ? `<p class="cfb"><button class="btn" data-cf="">${X('Show all games', 'Tüm maçları göster')}</button><a class="btn" href="${link(champF.id)}">${X(`${esc(of)} build`, `${esc(of)} dizilimi`)}</a></p>` : ''}
 ${
   (laneF ? [] : noted.filter(inChamp)).map(g => gameRow(g)).join('') +
     G.map((g, i) => {
       const newDay = !i || dayKey(G[i - 1].created_at) != dayKey(g.created_at),
         a = newDay && gameSum(G.filter(x => dayKey(x.created_at) == dayKey(g.created_at)));
       const dl = newDay
         ? lpDay(
             lpg,
             G.filter(x => dayKey(x.created_at) == dayKey(g.created_at)),
           )
         : null;
       return `${newDay ? `<p class="dayh"><b>${dayName(g.created_at)}</b> <span class="m">${a.w} ${X('W', 'G')} ${a.n - a.w} ${X('L', 'M')}, ${f(kda(a), 2)} KDA</span>${dl == null ? '' : ` <b class="${cl(dl)}">${sg(dl, 0)} LP</b>`}</p>` : ''}${part ? '' : lpGroup(lpg.get(g.id))}${gameRow(g, lpg.get(g.id))}`;
     }).join('') ||
   `<div class="panel m">${D.gamesFailed ? X('Match history could not be loaded. Press Refresh.', 'Maç geçmişi alınamadı. Yenile’ye bas.') : champF ? X(`None of the last ${all.length} games were on ${esc(of)}.`, `Son ${all.length} maçta ${esc(of)} yok.`) : X('No recent games.', 'Yakın zamanda maç yok.')}</div>`
 }
 </div></div>`;
}
async function gameView(b) {
  const n = b.nextElementSibling;
  if (n?.classList.contains('det')) {
    n.remove();
    b.setAttribute('aria-expanded', 'false');
    return;
  }
  b.setAttribute('aria-expanded', 'true');
  const el = document.createElement('div'),
    me = S.last;
  el.className = 'det';
  el.innerHTML = loader();
  b.after(el);
  try {
    const j = await ask('game', { region: me.region, id: b.dataset.gid, at: b.dataset.at });
    el.innerHTML = (j.data.teams || [])
      .map(
        t =>
          `<div><h3 class="${t.game_stat?.is_win ? 'g' : 'b'}">${t.game_stat?.is_win ? X('Win', 'Galibiyet') : X('Loss', 'Mağlubiyet')} <span class="m">${t.game_stat?.champion_kill ?? ''} ${X('kills', 'skor')}, ${t.game_stat?.dragon_kill ?? 0} ${X('dragons', 'ejder')}, ${t.game_stat?.baron_kill ?? 0} baron</span></h3>${(
            t.participants || []
          )
            .map(p => {
              const u = { region: me.region, name: p.summoner?.game_name || '?', tag: p.summoner?.tagline || '' },
                s = p.stats || {};
              return `<a href="${esc(plink(u))}" class="${pk(u) == pk(me) ? 'me' : ''}">${face(p.champion_id, 28)}<span class="nm">${esc(u.name)}</span><span>${s.kill}/${s.death}/${s.assist}</span><span title="${X('Damage to champions', 'Şampiyonlara hasar')}">${kn(s.total_damage_dealt_to_champions)}</span></a>`;
            })
            .join('')}</div>`,
      )
      .join('');
  } catch (e) {
    el.innerHTML = `<p class="b">${esc(e.message)}</p>`;
  }
}
app.addEventListener('change', e => {
  if ('preg' in e.target.dataset) {
    S.preg = e.target.value;
    const g = e.target.previousElementSibling;
    if (g?.matches('img')) g.src = `/flags/${S.preg}.png`;
    save();
    $('#hq') ? $('#hq').focus() : render();
  }
});
