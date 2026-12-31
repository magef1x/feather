// Routing, clicks and startup. Loaded last
let shown = '';
async function render() {
  const my = ++seq,
    { a, q } = route();
  if (a[0] == 'solo' || a[0] == 'teams') play('solo');
  else if (a[0] == 'comp') play('comp');
  if (a[0] == 'c') curLane = q.get('lane') || '';
  document.body.classList.toggle('onart', a[0] == 'c' || (['aram', 'mayhem', 'arena'].includes(a[0]) && !!a[1]));
  // Drafting is read in seconds: no color wash and no snow behind it
  document.body.classList.toggle('calm', isDraft() || a[0] == 'prac' || a[0] == 'teams' || a[0] == 'train');
  $('#drop').innerHTML = '';
  chrome();
  document.title = 'Feather';
  // Never leave the previous page standing: a new page clears it at once, a filter change only dims it
  const page = ['c', 'p', 'aram', 'mayhem', 'arena', 'patch'].includes(a[0]) ? a.join('/') : a[0] || '';
  if (page != shown) app.innerHTML = loader();
  else app.classList.add('busy');
  shown = page;
  try {
    if (a[0] == 'c') await champView(my, a[1], a[2] == 'vs' ? a[3] : '', q.get('lane'));
    else if (a[0] == 'tier') await tierView(my);
    else if (a[0] == 'settings') {
      settingsView();
      if (a[1] == 'lists') $('#lists').scrollIntoView();
    } else if (a[0] == 'live') await liveView(my);
    else if (a[0] == 'esports') await esportsView(my);
    else if (a[0] == 'patch') await patchView(my, a[1]);
    else if (a[0] == 'mayhem') await (a[1] ? mayhemBuildView(my, a[1]) : mayhemView(my));
    else if (['aram', 'arena'].includes(a[0])) await (a[1] ? modeBuildView(my, a[0], a[1]) : modeView(my, a[0]));
    else if (a[0] == 'ladder') await ladderView(my);
    else if (a[0] == 'tft') await tftView(my);
    else if (a[0] == 'prac') await practiceView(my);
    else if (a[0] == 'teams') await teamsView(my);
    else if (a[0] == 'train') trainView();
    else if (a[0] == 'p') await playerView(my, a[1], decodeURIComponent(a[2] || ''), decodeURIComponent(a[3] || ''));
    else if (isDraft()) await draftView(my);
    else await homeView(my);
  } catch (e) {
    if (my == seq) app.innerHTML = fail(e);
  } finally {
    if (my == seq) app.classList.remove('busy');
  }
}
document.addEventListener('click', e => {
  const s = $('details.set');
  if (s.open && !s.contains(e.target) && !e.target.closest('#menu')) s.open = false;
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset,
    draft = isDraft();
  if ('retry' in d) return render();
  if ('reload' in d) return location.reload();
  if ('gid' in d) return gameView(b);
  if (d.es) {
    S.es = d.es;
    save();
    return render();
  }
  if (d.prac) {
    const [i, k] = d.prac.split(':');
    return pracOpen(esMatches[i].games[k]);
  }
  if (d.padd) return pracAdd(+d.padd);
  if ('pundo' in d) return pracUndo();
  if ('preset' in d || 'pnext' in d) {
    const p = prac();
    S.prac = { steps: [], used: 'pnext' in d ? [...p.used, ...sideOf('b', false), ...sideOf('r', false)] : [], names: p.names };
    save();
    return render();
  }
  if ('main' in d) {
    S.main = S.main && pk(S.main) == pk(S.last) ? null : S.last;
    if (S.main) S.preg = S.main.region;
    save();
    return render();
  }
  if (d.fav) {
    const p = S.last;
    if (p) {
      const k = pk(p),
        h = S.favs.some(x => pk(x) == k);
      S.favs = h ? S.favs.filter(x => pk(x) != k) : [p, ...S.favs].slice(0, 20);
      save();
      render();
    }
  } else if ('pfresh' in d) {
    b.disabled = true;
    playerView(++seq, S.last.region, S.last.name, S.last.tag, 1);
  } else if ('usepool' in d) {
    S.pool = [...new Set([...S.pool, ...d.usepool.split(',').map(Number)])];
    save();
    b.disabled = true;
    b.textContent = X('Added to my pool', 'Havuzuma eklendi');
  } else if (d.lane) {
    const { a } = route();
    S.lane = d.lane;
    sel = 0;
    save();
    if (a[0] == 'c') location.hash = link(bySlug[a[1]], d.lane);
    else if (a[0] == 'settings') return;
    else render();
  } else if (d.draft) {
    S.lane = d.draft;
    save();
    location.hash = '#/' + S.play;
  } else if (d.sel) {
    sel = +d.sel;
    draftView(++seq);
  } else if (d.ban) add('bans', +d.ban);
  else if (d.rm) {
    const [k, i] = d.rm.split(':');
    drop(k, +i);
  } else if ('nextgame' in d) nextGame();
  else if ('clear' in d) {
    askOwn = false;
    Object.assign(S, { enemies: [], allies: [], bans: [], used: [], locks: {}, alocks: {} });
    sel = 0;
    save();
    draftView(++seq);
    $('#i-enemies').focus();
  } else if ('pool' in d) {
    S.poolOnly = !S.poolOnly;
    sel = 0;
    save();
    draftView(++seq);
  } else if ('check' in d) doCheck();
  else if ('update' in d) doUpdate();
  else if ('refresh' in d) {
    b.disabled = true;
    ask('clear').then(
      () => {
        jc.clear();
        b.textContent = X('Refreshed', 'Yenilendi');
      },
      e => {
        b.disabled = false;
        b.textContent = e.message;
      },
    );
  } else if (d.mix) {
    S.mix = +d.mix;
    save();
    draftView(++seq);
  } else if (d.mode) {
    S.mode = d.mode;
    save();
    draft ? draftView(++seq) : render();
  } else if (d.star) {
    const i = +d.star;
    S.pool = S.pool.includes(i) ? S.pool.filter(x => x != i) : [...S.pool, i];
    save();
    if (route().a[0] == 'settings') listsView();
    else draft ? draftView(++seq) : render();
  } else if (d.unfav) {
    S.favs = S.favs.filter((_, k) => k != d.unfav);
    save();
    listsView();
  }
});
app.addEventListener('change', e => {
  const [s, k] = (e.target.dataset.lock || '').split(':'),
    v = e.target.value;
  if (!k) return;
  const K = S[LK[s]];
  if (v) {
    for (const x in K) if (K[x] == v) delete K[x];
    K[k] = v;
  } else delete K[k];
  e.target.blur();
  save();
  draftView(++seq);
});
// Missing splash art falls back to the square portrait
document.addEventListener(
  'error',
  e => {
    const i = e.target;
    if (i.dataset?.fb) {
      i.src = i.dataset.fb;
      delete i.dataset.fb;
    }
  },
  true,
);
const onScroll = () => document.body.classList.toggle('scrolled', scrollY > 4);
addEventListener('scroll', onScroll, { passive: true });
// Back returns to the same spot, with the same games open. Each step has a number in the browser history,
// and a step without one is new.
history.scrollRestoration = 'manual';
const places = new Map();
let step = 0,
  moves = 0;
function markStep(i) {
  step = i;
  if (history.state?.i != i) history.replaceState({ i }, '');
  $('#back').disabled = !i;
}
addEventListener('hashchange', async () => {
  moves++;
  if (!M) return; // still starting
  places.set(step, {
    y: scrollY,
    lane: laneF,
    champ: champF,
    open: [...document.querySelectorAll('[data-gid][aria-expanded=true]')].map(b => b.dataset.gid),
  });
  const known = history.state?.i,
    was = known == null ? null : places.get(known),
    move = moves;
  markStep(known ?? step + 1);
  if (was) {
    laneF = was.lane;
    champF = was.champ;
  }
  scrollTo(0, 0);
  await render();
  if (!was || move != moves) return;
  const games = [...document.querySelectorAll('[data-gid]')].filter(b => was.open.includes(b.dataset.gid));
  await Promise.all(games.map(gameView));
  if (move == moves) scrollTo(0, was.y);
});
/** The window may go back on its own for a mouse button or Alt and an arrow. Only step in if it did not */
function go(by) {
  if (by < 0 && !step) return;
  const before = moves;
  setTimeout(() => moves == before && history.go(by), 60);
}
$('#back').onclick = () => step && history.back();
for (const type of ['mousedown', 'mouseup', 'auxclick'])
  addEventListener(type, e => {
    if (e.button != 3 && e.button != 4) return;
    e.preventDefault();
    if (type == 'mouseup') go(e.button == 3 ? -1 : 1);
  });
addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.shiftKey || (e.key != 'ArrowLeft' && e.key != 'ArrowRight')) return;
  e.preventDefault();
  go(e.key == 'ArrowLeft' ? -1 : 1);
});
addEventListener('keydown', e => {
  // 1 to 5 choose a card, but not in the middle of a name such as j4
  if (/^[1-5]$/.test(e.key) && isDraft() && !['q', 'hq'].includes(document.activeElement.id) && !document.activeElement.value) {
    const c = document.querySelectorAll('.card')[e.key - 1];
    if (c) {
      e.preventDefault();
      sel = +c.dataset.sel;
      draftView(++seq);
    }
    return;
  }
  if ((e.key == '/' && !/INPUT|SELECT/.test(document.activeElement.tagName)) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() == 'k')) {
    e.preventDefault();
    ($('#hq') || $('#q')).focus();
  }
});
async function loadMeta() {
  setLang();
  backend.trayText(X('Open Feather', "Feather'ı aç"), X('Quit', 'Çıkış'));
  M = (await ask('meta', { lang: S.lang })).data;
  bySlug = Object.fromEntries(Object.entries(M.champs).map(([k, v]) => [v.s, +k]));
}

// boot.js calls this once the backend is ready
async function start() {
  ver = backend.version;
  // 2.1.0 also noted the LP of players you looked at. Keep only your own
  if (Object.keys(S.lp).some(k => !S.main || k != pk(S.main))) {
    S.lp = S.main && S.lp[pk(S.main)] ? { [pk(S.main)]: S.lp[pk(S.main)] } : {};
    save();
  }
  backend.onTop(S.top);
  backend.zoom(S.size);
  winter();
  backend.hotkey(S.key).catch(e => (keyError = String(e)));
  try {
    await loadMeta();
  } catch (e) {
    app.innerHTML = `<p style="padding:60px 0">${esc(e.message)}. <button data-reload><u>${X('Try again', 'Yeniden dene')}</u></button></p>`;
    return;
  }
  omni($('#q'), $('#drop'));
  if (!location.hash && S.start != 'home') history.replaceState(null, '', '#/' + S.start);
  markStep(history.state?.i || 0);
  backend.riotKey(riotKey.read());
  render();
  startNotes();
  // Left behind by 2.17.0
  localStorage.removeItem('featherOlymps');
  readLobby();
  if (S.auto)
    checkUpd().then(
      () => {
        chrome();
        if (route().a[0] == 'settings') settingsView();
      },
      () => {},
    );
}
