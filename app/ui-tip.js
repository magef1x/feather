// The box that opens over items, runes, spells and augments
const augTips = new Map(); // filled by the pages that list augments
const RAR = () => ({ silver: X('Silver', 'Gümüş'), gold: X('Gold', 'Altın'), prismatic: X('Prismatic', 'Prizmatik') });
const coin = g => `<span class="coin">${Number(g).toLocaleString(TR ? 'tr-TR' : 'en-US')}</span>`;
const MARK = { 1: '<b>', 2: '</b>', 3: '<b class="ad">', 4: '<b class="ap">', 5: '<b class="hp">' };
const marked = t => esc(t).replace(/[\u0001-\u0005]/g, c => MARK[c.charCodeAt()]);
const priced = (id, s) => `<span class="pcd">${item(id, s)}${M.info?.[id]?.g ? coin(M.info[id].g) : ''}</span>`;
function tipHtml(kind, id) {
  const head = (img, name, sub) => `<div class="th">${img}<span><b>${esc(name)}</b>${sub}</span></div>`;
  if (kind == 'i') {
    const x = M.info?.[id];
    if (!x) return '';
    const pic = (n, s) => `<img src="${dd()}item/${+n}.png" width="${s}" height="${s}" alt="">`;
    return (
      head(pic(id, 44), M.items[id], x.g ? coin(x.g) : '') +
      (x.s.length ? `<p class="ts">${x.s.map(marked).join('<br>')}</p>` : '') +
      x.d.map(l => `<p>${marked(l)}</p>`).join('') +
      (x.f.length ? `<div class="tf">${x.f.map(n => pic(n, 26) + coin(M.info[n]?.g || 0)).join('')}</div>` : '')
    );
  }
  if (kind == 's') {
    const x = M.spells[id];
    return x && head('', x.n, x.c ? `<small>${x.c} ${X('s cooldown', 'sn bekleme')}</small>` : '') + `<p>${marked(x.d || '')}</p>`;
  }
  if (kind == 'r') {
    const x = M.runes.flatMap(t => t.slots.flat()).find(r => r.id == id);
    return x && head('', x.n, '') + `<p>${marked(x.d || '')}</p>`;
  }
  const a = augTips.get(id);
  return (
    a &&
    head(`<img src="${esc(a.icon)}" width="44" height="44" alt="">`, a.name, `<small class="r-${a.rarity}">${RAR()[a.rarity]}</small>`) +
      `<p>${esc(a.desc)}</p>`
  );
}
/** A title as it is written in the page: one line, or a name with a list of points under it */
function textTip(t) {
  const L = t.split('\n').filter(Boolean),
    row = l => {
      const p = l.match(/^(.+?) ([+−]\d+[.,]\d)$/);
      if (p) return `<div class="tr"><span>${esc(p[1])}</span><b class="${p[2][0] == '+' ? 'g' : 'b'}">${p[2]}</b></div>`;
      if (/:$/.test(l)) return `<div class="tl">${esc(l.slice(0, -1))}</div>`;
      const rare = l.match(/^(Rare pick|Nadir pick): (.+)$/);
      return rare ? `<p class="tw"><b>${rare[1]}</b>${esc(rare[2])}</p>` : `<p>${esc(l)}</p>`;
    };
  return L.length > 1 && !/[:.]$|[+−]\d/.test(L[0]) && !/^(Rare|Nadir) pick/.test(L[0])
    ? `<div class="th"><b>${esc(L[0])}</b></div>${L.slice(1).map(row).join('')}`
    : L.map(row).join('');
}
const tipBox = $('#tip');
let tipFor = null,
  tipWait = 0,
  bare = [];
// The browser shows its own box for a title, so an element loses it while the mouse is on it and gets it back after
function takeTitles(at) {
  for (const el of bare)
    if (!el.contains(at)) {
      if (!el.title) el.title = el.dataset.title;
      delete el.dataset.title;
    }
  bare = bare.filter(el => el.contains(at));
  for (let el = at; el?.closest; el = el.parentElement)
    if (el.title) {
      el.dataset.title = el.title;
      el.removeAttribute('title');
      if (!bare.includes(el)) bare.push(el);
    }
}
function openTip(t) {
  if (!t.isConnected) return;
  const [k, ...id] = (t.dataset.tip || '').split(':'),
    html = t.dataset.tip ? M && tipHtml(k, id.join(':')) : textTip(t.dataset.title);
  tipBox.hidden = !html;
  if (!html) return;
  const more = t.dataset.tip && t.closest('[data-more]')?.dataset.more;
  tipBox.classList.toggle('txt', !t.dataset.tip);
  tipBox.style.left = 0;
  tipBox.innerHTML = html + (more ? `<p class="tm">${esc(more)}</p>` : '');
  const r = t.getBoundingClientRect(),
    w = tipBox.offsetWidth,
    h = tipBox.offsetHeight;
  tipBox.style.left = Math.max(10, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 22)) + 'px';
  tipBox.style.top = (r.top - h - 10 > 6 ? r.top - h - 10 : Math.min(r.bottom + 10, innerHeight - h - 8)) + 'px';
}
document.addEventListener('mouseover', e => {
  takeTitles(e.target);
  const near = e.target.closest?.('[data-tip],[data-title]'),
    // A portrait only knows its name. The button around it knows more
    t = near?.dataset.tip ? near : near?.closest('button[data-title], a[data-title]') || near;
  if (t == tipFor) return;
  tipFor = t;
  clearTimeout(tipWait);
  if (!t) {
    tipBox.hidden = true;
    return;
  }
  // Items open at once. Plain texts wait a moment, unless a box is open already, so they do not flash by
  if (t.dataset.tip || !tipBox.hidden) openTip(t);
  else tipWait = setTimeout(openTip, 250, t);
});
const hideTip = () => {
  clearTimeout(tipWait);
  tipBox.hidden = true;
  tipFor = null;
};
document.documentElement.addEventListener('mouseleave', () => {
  takeTitles(null);
  hideTip();
});
addEventListener('scroll', hideTip, { passive: true });
addEventListener('hashchange', hideTip);
addEventListener('mousedown', hideTip);
