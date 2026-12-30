// Live game page
let lkey = '';
/** The region is only asked for when it could not be found out */
const liveHead = (r, ask) =>
  `<div class="row wrap" style="margin:14px 0"><h1 style="font-size:34px">${X('Live game', 'Canlı maç')}</h1>${
    ask
      ? `<label class="row m end">${X('Your region', 'Bölgen')} ${regSelect()}</label>`
      : r
        ? `<span class="row m end" style="gap:8px">${flag(r, 22)}${r.toUpperCase()}</span>`
        : ''
  }</div>`;
/**
 * The game does not say which server it runs on, but it does say who is playing. Look that player up,
 * the likeliest regions first: your own account, the last region used, the one the tag points to, then the rest.
 */
let liveAt = { who: '', region: '' };
async function liveRegion(me) {
  if (!me?.name || !me.tag) return '';
  const who = (me.name + '#' + me.tag).toLowerCase();
  if (liveAt.who == who) return liveAt.region;
  const same = S.main && (S.main.name + '#' + S.main.tag).toLowerCase() == who && S.main.region,
    hint = Object.keys(TAG).find(k => TAG[k] == me.tag.toUpperCase() || k.toUpperCase() == me.tag.toUpperCase()),
    order = [...new Set([same, S.main?.region, S.preg, hint, ...Object.keys(TAG)].filter(Boolean))];
  // The same Riot ID can exist on several servers, mostly as empty accounts. Take the one with ranked games,
  // and without any, the one with the highest level
  const seen = [];
  let broken = false;
  for (let i = 0; !same && i < order.length && !seen.some(x => x.games); i += 3)
    await Promise.all(
      order.slice(i, i + 3).map(r =>
        ask('player', { region: r, name: me.name, tag: me.tag, light: 1 }).then(
          j =>
            seen.push({
              r,
              games: (j.data.league_stats || []).reduce((a, x) => a + (x.win || 0) + (x.lose || 0), 0),
              level: j.data.level || 0,
            }),
          e => {
            if (e.raw != 'Player not found') broken = true;
          },
        ),
      ),
    );
  const region = same || seen.sort((a, b) => b.games - a.games || b.level - a.level)[0]?.r || '';
  // Remember a clear answer only, so a dropped connection is tried again
  if (region || !broken) liveAt = { who, region };
  if (region && region != S.preg) {
    S.preg = region;
    save();
  }
  return region;
}
const waiting = () =>
  (app.innerHTML =
    liveHead() +
    `<div class="panel" id="lw" style="padding:44px 30px;text-align:center"><h2>${X('Waiting for a game', 'Maç bekleniyor')}</h2><p class="m" style="margin-top:8px">${X('Leave this open. Everyone in the match shows up here once the loading screen starts.', 'Bu sayfayı açık bırak. Yükleme ekranı başlayınca maçtaki herkes burada görünür.')}</p></div>`);
async function liveView(my) {
  // Show the page at once; asking the game can take a moment
  if (!$('#lw') && !$('.lt')) waiting();
  const d = (await ask('live')).data;
  if (my != seq) return;
  setTimeout(
    () => {
      if (my == seq && route().a[0] == 'live') liveView(my);
    },
    d.on ? 20000 : 4000,
  );
  if (!d.on) {
    lkey = '';
    if (!$('#lw')) waiting();
    return;
  }
  const found = await liveRegion(d.players.find(p => p.me));
  if (my != seq) return;
  const key = S.preg + S.lang + d.players.map(p => p.name + p.tag + p.champ).join();
  if (key == lkey && $('.lt')) return;
  lkey = key;
  const by = Object.fromEntries(Object.entries(M.champs).map(([k, v]) => [v.i.toLowerCase(), +k])),
    cid = p => by[p.champ.toLowerCase()] || 0,
    P = d.players.map((p, i) => ({ ...p, i, c: cid(p) })),
    me = P.find(p => p.me),
    mine = me?.team || 'ORDER',
    opp = me?.pos && P.find(p => p.team != mine && p.pos == me.pos);
  if (me?.c) ambc(me.c);
  const o = p => (LS.indexOf(p.pos) + 6) % 6;
  const card = p => {
    const u = { region: S.preg, name: p.name, tag: p.tag },
      ok = p.name && p.tag && !p.bot;
    return `<${ok ? `a href="${esc(plink(u))}"` : 'div'} class="lp ${p.me ? 'me' : ''}">${p.c ? face(p.c, 50) : '<span></span>'}<span class="nm">${p.bot || p.name ? `<b>${esc(p.bot ? nm(p.c) + ' bot' : p.name)}</b>` : anonTag()}<span id="pr${p.i}"></span><small>${p.c ? esc(nm(p.c)) : ''}${p.pos ? ', ' + LN[p.pos] : ''}</small></span><span class="lr" id="lr${p.i}">${ok ? '<small>…</small>' : ''}</span></${ok ? 'a' : 'div'}>`;
  };
  app.innerHTML =
    liveHead(found, !found) +
    `<div class="lt">${[mine, mine == 'ORDER' ? 'CHAOS' : 'ORDER']
      .map(
        (t, k) =>
          `<div class="panel"><h2 class="${k ? 'b' : 'g'}" style="margin-bottom:10px">${k ? X('Enemy team', 'Rakip takım') : X('Your team', 'Takımın')}</h2>${P.filter(
            p => p.team == t,
          )
            .sort((a, b) => o(a) - o(b))
            .map(card)
            .join('')}</div>`,
      )
      .join(
        '',
      )}</div>${me?.c ? `<p style="margin-top:14px"><a class="btn" style="display:inline-block" href="${link(me.c, me.pos, opp?.c)}">${opp?.c ? X(`Your build vs ${esc(nm(opp.c))}`, `${esc(nm(opp.c))} karşısında build’in`) : X('Your build', 'Build’in')}</a></p>` : ''}${found ? '' : `<p class="m" style="font-size:13px;margin-top:14px">${X('Your region could not be found out. Choose it above.', 'Bölgen bulunamadı. Yukarıdan seç.')}</p>`}`;
  const q = P.filter(p => p.name && p.tag && !p.bot).sort((a, b) => (a.pos == me?.pos ? 0 : 1) - (b.pos == me?.pos ? 0 : 1));
  const work = async () => {
    for (let p; (p = q.shift());) {
      if (my != seq || lkey != key) return;
      let h;
      try {
        const j = await ask('player', { region: S.preg, name: p.name, tag: p.tag, light: 1 });
        if (j.data.pro && lkey == key && $('#pr' + p.i)) $('#pr' + p.i).innerHTML = proTag(j.data.pro);
        const s = (j.data.league_stats || []).find(x => /SOLO/.test(x.game_type)),
          t = s?.tier_info,
          n = (s?.win || 0) + (s?.lose || 0),
          c = (j.data.most_champions?.champion_stats || []).find(c => c.id == p.c);
        h = `<span><b style="color:${RC[t?.tier] || 'var(--m)'}">${rk(t)}${t?.tier ? ` ${t.lp ?? 0} LP` : ''}</b><small>${n ? `<span class="${cl(wp(s.win, n) - 50)}">${pc(wp(s.win, n), 0)}</span>, ${n} ${X('games', 'maç')}` : ''}</small></span><span><b>${c ? `<span class="${cl(wp(c.win, c.play) - 50)}">${pc(wp(c.win, c.play), 0)}</span>` : '–'}</b><small>${c ? `${c.play} ${X('on', 'maç')} ${esc(nm(p.c))}` : X('Rarely plays this', 'Bunu az oynuyor')}</small></span>`;
      } catch (e) {
        h = `<small>${esc(e.message)}</small>`;
      }
      const el = $('#lr' + p.i);
      if (el && lkey == key) el.innerHTML = h;
    }
  };
  for (let i = 0; i < 4; i++) work();
}
