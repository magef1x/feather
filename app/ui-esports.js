// Esports page: recent professional matches with full drafts
const teamName = t => t.replace(/ \([^)]*\)$/, '');
let byName = null;
function champByName(n) {
  if (!byName || byName.M !== M) {
    byName = { M, wukong: 62, nunu: 20, nunuwillump: 20, renataglasc: 888 };
    for (const id in M.champs) byName[norm(M.champs[id].i)] = byName[norm(M.champs[id].n)] = +id;
  }
  return byName[norm(n)] || 0;
}
const LEAGUES = ['CBLOL', 'FST', 'LCK', 'LCP', 'LCS', 'LEC', 'LPL', 'MSI', 'WCS'];
const league = l => (LEAGUES.includes(l) ? `<img src="/leagues/${l.toLowerCase()}.png" height="20" alt="">` : '');
const esMatches = [];
function esDraft(g, blue) {
  const picks = (blue ? g.ap : g.bp).map(champByName),
    bans = (blue ? g.ab : g.bb).map(champByName),
    won = g.win == (blue ? g.a : g.b);
  return `<div class="eside ${blue ? 'blue' : 'red'}"><p><b>${esc(teamName(blue ? g.a : g.b))}</b> ${won ? `<span class="g">${X('Win', 'Kazandı')}</span>` : ''}</p>
 <div class="row" style="gap:6px">${picks.map(id => (id ? `<a href="${link(id)}">${face(id, 46)}</a>` : '<i class="slot" style="width:46px;height:46px;margin:0"></i>')).join('')}</div>
 <div class="row bn" style="gap:6px">${bans.map(id => (id ? face(id, 26) : '')).join('')}</div></div>`;
}
async function esportsView(my) {
  if (!$('.es')) app.innerHTML = `<p class="m" style="padding:60px 0">${X('Loading…', 'Yükleniyor…')}</p>`;
  const r = await ask('esports');
  if (my != seq) return;
  const leagues = [...new Set(r.data.map(m => m.league))];
  if (S.es != 'all' && !leagues.includes(S.es)) S.es = 'all';
  const L = r.data.filter(m => S.es == 'all' || m.league == S.es).slice(0, 40);
  esMatches.splice(0, Infinity, ...L);
  const first = champByName(L[0]?.games.at(-1)?.ap[0] || '');
  if (first) ambc(first);
  app.innerHTML = `<div class="es"><div class="row wrap" style="margin:14px 0"><h1 style="font-size:34px">${X('Esports drafts', 'Espor draftları')}</h1><div class="end">${tabs({ all: X('All', 'Hepsi'), ...Object.fromEntries(leagues.map(l => [l, league(l) + esc(l == 'WCS' ? 'Worlds' : l)])) }, S.es, 'es')}</div></div>
 ${L.map((m, i) => {
   const g = m.games.at(-1),
     won = t => m.games.filter(x => x.win == t).length,
     A = m.games[0].a,
     B = m.games[0].b;
   return `<details class="em" ${i ? '' : 'open'}><summary><span class="m">${new Date(m.date).toLocaleDateString(TR ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' })}</span><span class="tm ${won(A) > won(B) ? '' : 'm'}">${esc(teamName(A))}</span><b>${won(A)} – ${won(B)}</b><span class="tm ${won(B) > won(A) ? '' : 'm'}">${esc(teamName(B))}</span><span class="m ev">${league(m.league)}${esc(m.event)}</span></summary>
 ${m.games.map((g, k) => `<div class="eg"><div class="m">${X('Game', 'Maç')} ${g.n || k + 1}<small>${esc(g.length || '')}</small></div>${esDraft(g, true)}${esDraft(g, false)}<button class="btn" data-prac="${i}:${k}">${X('Open in practice', 'Prac’te aç')}</button></div>`).join('')}</details>`;
 }).join('')}
 <p class="m" style="font-size:13px;margin-top:18px">${X('Data: Leaguepedia, CC BY-SA 3.0. Champions are listed top to support, not in pick order.', 'Veri: Leaguepedia, CC BY-SA 3.0. Şampiyonlar pick sırasıyla değil, üstten desteğe dizili.')}</p>${sorry(r)}</div>`;
}
