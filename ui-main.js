// Routing, clicks and startup. Loaded last
async function render() {
  const my = ++seq,
    { a, q } = route();
  if (a[0] == 'solo') play('solo');
  else if (a[0] == 'comp') play('comp');
  if (a[0] == 'c') curLane = q.get('lane') || '';
  document.body.classList.toggle('onart', a[0] == 'c');
  $('#drop').innerHTML = '';
  chrome();
  document.title = 'Feather';
  try {
    if (a[0] == 'c') await champView(my, a[1], a[2] == 'vs' ? a[3] : '', q.get('lane'));
    else if (a[0] == 'tier') await tierView(my);
    else if (a[0] == 'settings') settingsView();
    else if (a[0] == 'live') await liveView(my);
    else if (a[0] == 'p') await playerView(my, a[1], decodeURIComponent(a[2] || ''), decodeURIComponent(a[3] || ''));
    else if (isDraft()) await draftView(my);
    else await homeView(my);
  } catch (e) {
    if (my == seq)
      app.innerHTML =
        fail(e) +
        (a[2] == 'vs' && bySlug[a[1]]
          ? `<p style="margin-top:12px"><a href="${link(bySlug[a[1]], q.get('lane'))}"><u>${X('Open the general ', '') + esc(nm(bySlug[a[1]])) + X(' build', ' genel build’ini aç')}</u></a></p>`
          : '');
  }
}
document.addEventListener('click', e => {
  const s = $('details.set');
  if (s.open && !s.contains(e.target)) s.open = false;
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset,
    draft = isDraft();
  if ('retry' in d) return render();
  if ('reload' in d) return location.reload();
  if ('gid' in d) return gameView(b);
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
  } else if (d.rm) {
    const [k, i] = d.rm.split(':');
    drop(k, +i);
  } else if ('clear' in d) {
    Object.assign(S, { enemies: [], allies: [], bans: [], locks: {}, alocks: {} });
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
    post('/api/clear').then(
      () => {
        jc.clear();
        b.textContent = X('Refreshed', 'Yenilendi');
      },
      e => {
        b.disabled = false;
        b.textContent = e.message;
      },
    );
  } else if (d.mode) {
    S.mode = d.mode;
    save();
    draft ? draftView(++seq) : render();
  } else if (d.star) {
    const i = +d.star;
    S.pool = S.pool.includes(i) ? S.pool.filter(x => x != i) : [...S.pool, i];
    save();
    draft ? draftView(++seq) : render();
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
addEventListener('hashchange', () => {
  render();
  scrollTo(0, 0);
});
addEventListener('keydown', e => {
  if (/^[1-5]$/.test(e.key) && isDraft() && !['q', 'hq'].includes(document.activeElement.id)) {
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
  M = (
    await fetch('/api/meta?lang=' + S.lang)
      .then(r => r.json())
      .then(j => {
        if (j.error) throw Error(err(j.error));
        return j;
      })
  ).data;
  bySlug = Object.fromEntries(Object.entries(M.champs).map(([k, v]) => [v.s, +k]));
}

loadMeta()
  .then(() => {
    omni($('#q'), $('#drop'));
    if (!location.hash && S.start != 'home') history.replaceState(null, '', '#/' + S.start);
    render();
    fetch('/api/version')
      .then(r => r.json())
      .then(j => {
        ver = j.data.version;
        if (route().a[0] == 'settings') settingsView();
        if (S.auto)
          return checkUpd().then(() => {
            chrome();
            if (route().a[0] == 'settings') settingsView();
          });
      })
      .catch(() => {});
  })
  .catch(e => (app.innerHTML = `<p>${esc(e.message)}. <button data-reload><u>${X('Try again', 'Yeniden dene')}</u></button></p>`));
