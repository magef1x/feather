// Compare: type both teams and see who is ahead, lane by lane, what each side is missing and how to play it.
// Same numbers as the draft page. One point is about one percentage point of win rate (see README).
const duel = () => (S.duel ??= { us: [], them: [], locks: {} });
const sideNames = () => ({ us: X('Your team', 'Takımın'), them: X('Enemies', 'Rakipler') });
/** Takes over what is typed in the Solo Q draft, with the selected pick as your own */
function duelFromDraft() {
  const mine = +document.querySelector('.card.on, .mini.on')?.dataset.sel,
    them = [...S.enemies],
    us = [...S.allies, mine].filter((x, i, L) => M.champs[x] && L.indexOf(x) == i).slice(0, 5);
  S.duel = { us, them, locks: { ...S.locks, ...S.alocks, ...(mine ? { [mine]: S.lane } : {}) } };
  save();
  location.hash = '#/teams';
}
/** One lane for each champion: the likeliest way to spread them out */
function spread(ids, shares, locks) {
  let best = [],
    top = -1;
  const go = (i, used, w, L) => {
    if (i == ids.length) {
      if (w > top) [top, best] = [w, L];
      return;
    }
    for (const l of LS)
      if (!used.includes(l)) go(i + 1, [...used, l], w * (locks[ids[i]] == l ? 1e4 : Math.max(shares[i]?.[l] ?? 20, 0.2) / 100), [...L, l]);
  };
  go(0, [], 1, []);
  return best;
}
/** T is { us: [...], them: [...] } of { id, lane, d: champion data, team: synergy data }. Everything is seen from your side */
function duelMath({ us, them }) {
  const lead = p => (p.d ? p.d.header.wr - p.d.header.avgWr : 0),
    row = (L, id) => L?.find(x => x[0] == id),
    against = (a, b) => {
      const x = row(a.d?.enemy[b.lane], b.id),
        y = row(b.d?.enemy[a.lane], a.id);
      // Each page sees a matchup a little in its own favor, so both are asked
      return x && y ? (shrink(x) - shrink(y)) / 2 : x ? shrink(x) : y ? -shrink(y) : 0;
    },
    withMate = (a, b) => {
      const x = row(a.team?.[b.lane], b.id),
        y = row(b.team?.[a.lane], a.id);
      return x && y ? (shrink(x) + shrink(y)) / 2 : shrink(x || y);
    },
    pairs = T => T.flatMap((a, i) => T.slice(i + 1).map(b => ({ a, b, v: withMate(a, b) }))),
    sum = L => L.reduce((q, x) => q + x, 0),
    duels = us.flatMap(a => them.map(b => ({ a, b, v: against(a, b) }))),
    pu = pairs(us),
    pt = pairs(them),
    champs = sum(us.map(lead)) - sum(them.map(lead)),
    fights = sum(duels.map(x => x.v)),
    mates = sum(pu.map(x => x.v)) - sum(pt.map(x => x.v)),
    // What one champion brings: itself, its matchups and half of each pair it is in
    worth = (p, mine) =>
      lead(p) +
      sum(duels.filter(x => (mine ? x.a : x.b) == p).map(x => (mine ? x.v : -x.v))) +
      sum((mine ? pu : pt).filter(x => x.a == p || x.b == p).map(x => x.v / 2));
  return {
    champs,
    fights,
    mates,
    total: champs + fights + mates,
    duels,
    pairs: { us: pu, them: pt },
    worth: { us: us.map(p => ({ p, v: worth(p, true) })), them: them.map(p => ({ p, v: worth(p, false) })) },
  };
}
/** What stands out about one side, good and bad, as [good, text] */
function duelNotes(side, T, R) {
  const L = T[side],
    foe = side == 'us' ? 'them' : 'us',
    sign = side == 'us' ? 1 : -1,
    out = [],
    hi = (A, f) => [...A].sort((a, b) => f(b) - f(a))[0],
    N = p => esc(nm(p.id));
  if (L.length >= 3) for (const n of needs(L.map(p => p.id)) || []) if (!n.ok) out.push([false, n.no]);
  const dmg = L.map(p => p.d?.header.damage).filter(Boolean);
  if (dmg.length >= 4) {
    const ad = dmg.reduce((a, d) => a + d.physical, 0),
      ap = dmg.reduce((a, d) => a + d.magic, 0),
      share = (Math.max(ad, ap) / dmg.reduce((a, d) => a + d.physical + d.magic + d.true, 0)) * 100;
    if (share > 65)
      out.push([
        false,
        ad > ap
          ? X(`${pc(share, 0)} of the damage is AD, armor stops it`, `Hasarın ${pc(share, 0)} kadarı AD, zırhla durur`)
          : X(`${pc(share, 0)} of the damage is AP, magic resist stops it`, `Hasarın ${pc(share, 0)} kadarı AP, büyü direnciyle durur`),
      ]);
  }
  if (L.length >= 2 && T[foe].length) {
    const W = R.worth[side],
      best = hi(W, x => x.v),
      worst = hi(W, x => -x.v);
    if (best.v >= 1) {
      // Seen from your side: your best champion, and theirs with the one of yours that handles it best
      const answer =
        side == 'them' &&
        hi(
          R.duels.filter(x => x.b == best.p),
          x => x.v,
        );
      out.push([
        true,
        side == 'us'
          ? X(`${N(best.p)} fits this game best, ${sg(best.v)}`, `Bu maça en uygun olan ${N(best.p)}, ${sg(best.v)}`)
          : X(`${N(best.p)} is their biggest threat, ${sg(best.v)}`, `En büyük tehdit ${N(best.p)}, ${sg(best.v)}`) +
            (answer?.v >= 0.5 ? X(`. ${N(answer.a)} does best against it`, `. Ona karşı en iyisi ${N(answer.a)}`) : ''),
      ]);
    }
    if (worst.v <= -1) {
      const why = hi(
        R.duels.filter(x => (side == 'us' ? x.a : x.b) == worst.p),
        x => -x.v * sign,
      );
      out.push([
        false,
        X(`${N(worst.p)} has the hardest game, ${sg(worst.v)}`, `En zor maç ${N(worst.p)} için, ${sg(worst.v)}`) +
          (why && why.v * sign < -0.5
            ? X(`, mostly because of ${N(side == 'us' ? why.b : why.a)}`, `, en çok ${N(side == 'us' ? why.b : why.a)} yüzünden`)
            : ''),
      ]);
    }
  }
  const lanes = R.duels.filter(x => x.a.lane == x.b.lane && x.a.d && x.b.d),
    lost = hi(lanes, x => -x.v * sign);
  if (lost && lost.v * sign <= -1)
    out.push([
      false,
      X(
        `${LN[lost.a.lane]} is the hardest lane, ${N(side == 'us' ? lost.a : lost.b)} against ${N(side == 'us' ? lost.b : lost.a)} ${sg(lost.v * sign)}`,
        `En zor koridor ${LN[lost.a.lane]}, ${N(side == 'us' ? lost.a : lost.b)} ${N(side == 'us' ? lost.b : lost.a)} karşısında ${sg(lost.v * sign)}`,
      ),
    ]);
  const pair = hi(R.pairs[side], x => x.v),
    clash = hi(R.pairs[side], x => -x.v);
  if (pair?.v >= 0.7)
    out.push([
      true,
      X(`${N(pair.a)} and ${N(pair.b)} work well together, ${sg(pair.v)}`, `${N(pair.a)} ve ${N(pair.b)} iyi uyuyor, ${sg(pair.v)}`),
    ]);
  if (clash?.v <= -0.7)
    out.push([
      false,
      X(
        `${N(clash.a)} and ${N(clash.b)} do not work well together, ${sg(clash.v)}`,
        `${N(clash.a)} ve ${N(clash.b)} pek uyuşmuyor, ${sg(clash.v)}`,
      ),
    ]);
  return out.sort((a, b) => b[0] - a[0]);
}
async function teamsView(my) {
  const D = duel(),
    names = sideNames();
  if (!$('#tv')) {
    app.innerHTML = `<div id="tv" class="comp">${Object.keys(names)
      .map(
        k =>
          `<div class="foe"><span class="m" style="padding-top:16px">${names[k]}</span><div id="s-${k}" style="display:contents"></div><div class="find"><input id="i-${k}" autocomplete="off" aria-label="${names[k]}, ${X('add', 'ekle')}"><div class="drop" id="d-${k}"></div></div></div>`,
      )
      .join('')}</div><p class="how" id="how"></p><div id="cmp"></div>`;
    for (const k in names)
      finder(
        $('#i-' + k),
        $('#d-' + k),
        id => {
          const d = duel();
          if ([...d.us, ...d.them].includes(id) || d[k].length >= 5) return;
          d[k].push(id);
          save();
          teamsView(++seq).then(() => {});
          // The fifth champion of your team is the last one, so go on with theirs
          if (d[k].length == 5) $(k == 'us' && d.them.length < 5 ? '#i-them' : '#i-' + k)?.focus();
        },
        {
          undo: () => duelDrop(duel()[k].at(-1)),
          rest(v) {
            const x = duel()[k].at(-1);
            return (
              x &&
              M.champs[x].n
                .split(/[ '.&]+/)
                .slice(1)
                .some(w => norm(w) == v)
            );
          },
        },
      );
    $(D.us.length < 5 ? '#i-us' : '#i-them').focus();
  }
  $('#how').textContent = D.us.length + D.them.length ? '' : modeHelp('teams');
  $('#fx').innerHTML = D.us.length + D.them.length ? `<button class="btn" data-duelclear>${X('Start over', 'Baştan başla')}</button>` : '';
  const T = Object.fromEntries(Object.keys(names).map(k => [k, D[k].map(id => ({ id }))])),
    all = [...T.us, ...T.them],
    base = new Map();
  const slots = () => {
    for (const k in names) {
      const L = spread(
        T[k].map(p => p.id),
        T[k].map(p => base.get(p.id)?.lanes),
        D.locks,
      );
      T[k].forEach((p, i) => (p.lane = L[i]));
      $('#i-' + k).placeholder = T[k].length ? X('Next', 'Sıradaki') : X('Champion', 'Şampiyon');
      $('#i-' + k).parentNode.hidden = T[k].length >= 5;
      const box = $('#s-' + k);
      if (box.contains(document.activeElement) && document.activeElement.tagName == 'SELECT') continue;
      box.innerHTML =
        T[k]
          .map(p => {
            const ok = base.has(p.id) || D.locks[p.id];
            return `<div class="e"><button data-dueldrop="${p.id}" title="${esc(nm(p.id))}${X(', remove', ', çıkar')}" aria-label="${esc(nm(p.id))} ${X('remove', 'çıkar')}">${face(p.id, 54)}</button><select data-duellane="${p.id}" class="${D.locks[p.id] ? 'lk' : ''}" aria-label="${esc(nm(p.id))} ${X('lane', 'koridoru')}">${ok ? '' : '<option value="">…</option>'}${LS.map(l => `<option value="${l}" ${ok && l == p.lane ? 'selected' : ''}>${LN[l]}</option>`).join('')}</select></div>`;
          })
          .join('') + '<div class="slot"></div>'.repeat(5 - T[k].length);
    }
  };
  const paint = () => {
    if (my == seq && $('#cmp')) $('#cmp').innerHTML = T.us.length && T.them.length ? duelHtml(T, left) : '';
  };
  let left = all.length;
  slots();
  if (!all.length) {
    $('#cmp').innerHTML = '';
    return;
  }
  const failed = [];
  await Promise.all(
    all.map(p =>
      api('champion/' + M.champs[p.id].s).then(
        r => base.set(p.id, r.data),
        () => failed.push(p.id),
      ),
    ),
  );
  if (my != seq) return;
  slots();
  await Promise.all(
    all.map(async p => {
      const s = M.champs[p.id].s,
        b = base.get(p.id);
      if (b) {
        p.d = b.header.lane == p.lane ? b : ((await api('champion/' + s, { lane: p.lane }).catch(() => null))?.data ?? b);
        p.team = (await api('team/' + s, { lane: p.lane, patch: S.patch || b.header.patch }).catch(() => null))?.data.team;
      }
      left--;
      paint();
    }),
  );
  if (my == seq && failed.length && $('#cmp'))
    $('#cmp').insertAdjacentHTML(
      'beforeend',
      `<p class="b">${X('No data for', 'Veri yok:')} ${failed.map(id => esc(nm(id))).join(', ')}</p>`,
    );
}
function duelHtml(T, left) {
  const R = duelMath(T),
    full = T.us.length == 5 && T.them.length == 5 && !left,
    // Measured on finished games: one point is 1.02 percentage points around an even game
    odds = 100 / (1 + Math.exp(-R.total * 0.0408)),
    at = (k, l) => T[k].find(p => p.lane == l),
    head = left
      ? X('Reading the numbers…', 'Sayılar okunuyor…')
      : R.total > 2
        ? X('Your draft is ahead', 'Senin draftın önde')
        : R.total < -2
          ? X('Their draft is ahead', 'Onların draftı önde')
          : X('An even draft', 'Dengeli draft'),
    part = (t, v, tip) => `<div title="${esc(tip)}"><span class="m">${t}</span><b class="${cl(v)}">${sg(v)}</b></div>`,
    who = (p, right) =>
      p
        ? `<a class="dp ${right ? 'r' : ''}" href="${link(p.id, p.lane)}">${face(p.id, 38)}<span><b>${esc(nm(p.id))}</b><small>${p.d ? pc(p.d.header.wr) : '…'}</small></span></a>`
        : `<span class="dp ${right ? 'r' : ''} m">${X('not picked', 'seçilmedi')}</span>`,
    list = k => {
      const L = left ? [] : duelNotes(k, T, R);
      return `<div class="panel"><h2>${sideNames()[k]}</h2>${L.map(([ok, t]) => `<p class="dnote"><span class="${ok ? 'g' : 'b'}">${ok ? '✓' : '!'}</span>${t}</p>`).join('') || `<p class="m">${left ? '…' : X('Nothing stands out', 'Öne çıkan bir şey yok')}</p>`}</div>`;
    };
  return `<div class="panel dv"><div class="dh"><div><h2>${head}</h2><p class="m">${full ? X(`Teams with a draft like yours win about ${pc(odds, 0)}. The rest is playing it`, `Böyle bir draftı olan takım yaklaşık ${pc(odds, 0)} kazanıyor. Gerisi oynamak`) : X('Complete once both teams have five', 'İki takım da beş olunca tamamlanır')}</p></div><strong class="${Math.abs(R.total) > 2 ? cl(R.total) : ''}">${sg(R.total)}</strong></div>
 <div class="bar2" role="img" aria-label="${pc(odds, 0)}"><i style="width:${odds}%"></i></div>
 <div class="dparts">${part(X('Champions', 'Şampiyonlar'), R.champs, X('How strong the champions are right now, whoever they face', 'Şampiyonların şu anki gücü, rakipten bağımsız'))}${part(X('Matchups', 'Eşleşmeler'), R.fights, X('Every one of yours against every one of theirs', 'Seninkilerin her birinin onlarınkilere karşı durumu'))}${part(X('Teamwork', 'Takım uyumu'), R.mates, X('How well your champions go together, compared with theirs', 'Şampiyonlarının birbirine uyumu, onlarınkine kıyasla'))}</div></div>
 <div class="panel dl">${LS.map(l => {
   const a = at('us', l),
     b = at('them', l),
     v = a && b && a.d && b.d ? R.duels.find(x => x.a == a && x.b == b).v : null;
   return `<div>${who(a)}<div class="dm">${v == null ? `<span class="m">–</span>` : `<b class="${cl(v)}">${sg(v)}</b>`}<small>${LN[l]}</small></div>${who(b, true)}</div>`;
 }).join('')}</div>
 ${lengthRow(
   T.us.filter(p => p.d).map(p => p.d.time),
   T.them.filter(p => p.d).map(p => p.d.time),
   T.us[0].id,
 )}
 <div class="d2">${list('us')}${list('them')}</div>`;
}
function duelDrop(id) {
  const d = duel();
  for (const k of ['us', 'them']) d[k] = d[k].filter(x => x != id);
  delete d.locks[id];
  save();
  teamsView(++seq);
}
app.addEventListener('click', e => {
  const b = e.target.closest('button[data-dueldrop]');
  if (b) duelDrop(+b.dataset.dueldrop);
});
app.addEventListener('change', e => {
  const id = e.target.dataset.duellane;
  if (!id) return;
  duel().locks[id] = e.target.value;
  e.target.blur();
  save();
  teamsView(++seq);
});
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if ('duelclear' in b.dataset) {
    S.duel = null;
    save();
    app.innerHTML = '';
    teamsView(++seq);
  } else if ('compare' in b.dataset) duelFromDraft();
});
