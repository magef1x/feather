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
const tipBox = $('#tip');
let tipFor = null;
document.addEventListener('mouseover', e => {
  const t = e.target.closest?.('[data-tip]');
  if (t == tipFor) return;
  tipFor = t;
  const [k, ...id] = (t?.dataset.tip || '').split(':'),
    html = t && M && tipHtml(k, id.join(':'));
  tipBox.hidden = !html;
  if (!html) return;
  const more = t.closest('[data-more]')?.dataset.more;
  tipBox.innerHTML = html + (more ? `<p class="tm">${esc(more)}</p>` : '');
  const r = t.getBoundingClientRect(),
    w = tipBox.offsetWidth,
    h = tipBox.offsetHeight;
  tipBox.style.left = Math.max(10, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 22)) + 'px';
  tipBox.style.top = (r.top - h - 10 > 6 ? r.top - h - 10 : Math.min(r.bottom + 10, innerHeight - h - 8)) + 'px';
});
const hideTip = () => {
  tipBox.hidden = true;
  tipFor = null;
};
addEventListener('scroll', hideTip, { passive: true });
addEventListener('hashchange', hideTip);
addEventListener('mousedown', hideTip);
