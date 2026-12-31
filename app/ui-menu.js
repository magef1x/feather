// Feather's own dropdown. Every <select> keeps working as before; only the list that opens is ours
const REGION_NAMES = () => ({
  all: X('All regions', 'Tüm bölgeler'),
  euw: X('Europe West', 'Batı Avrupa'),
  eune: X('Europe Nordic and East', 'Kuzey ve Doğu Avrupa'),
  na: X('North America', 'Kuzey Amerika'),
  kr: X('Korea', 'Kore'),
  tr: X('Türkiye', 'Türkiye'),
  br: X('Brazil', 'Brezilya'),
  jp: X('Japan', 'Japonya'),
  lan: X('Latin America North', 'Latin Amerika Kuzey'),
  las: X('Latin America South', 'Latin Amerika Güney'),
  oce: X('Oceania', 'Okyanusya'),
  ru: X('Russia', 'Rusya'),
  vn: 'Vietnam',
  tw: X('Taiwan', 'Tayvan'),
  sg: X('Singapore', 'Singapur'),
  me: X('Middle East', 'Orta Doğu'),
});
// Regions of one country have its flag, the others a small map
const flagSrc = r => `/flags/${r}.${/^(all|euw|eune|na|lan|las|oce|me)$/.test(r) ? 'svg' : 'png'}`;
const flag = (r, w = 28) => `<img src="${esc(flagSrc(r))}" width="${w}" height="${(w * 3) / 4}" alt="">`;
// The region select with the flag of the chosen region in front
const regSelect = () =>
  `<span class="reg">${flag(S.preg, 24)}<select data-preg aria-label="${X('Region', 'Bölge')}">${regs()}</select></span>`;
const menu = $('#menu');
let menuFor = null,
  menuAt = 0,
  menuText = '',
  menuTyped = 0;
const emblem = (t, w = 28) => {
  const k = String(t || '')
    .toLowerCase()
    .replace('_plus', '');
  return RC[k.toUpperCase()] ? `<img src="/ranks/${k}.png" width="${w}" height="${w}" alt="">` : `<i style="width:${w}px"></i>`;
};
const ALL_RANKS = '<svg class="ar" viewBox="0 0 32 32" aria-hidden="true"><path d="m6 12 10-7 10 7M6 19l10-7 10 7M6 26l10-7 10 7"/></svg>';
const LANE_ICON = {
  top: 'M3 3h14l-4 4H7v6l-4 4z',
  jungle: 'M10 18C9 12 6 8 2 6c1 6 4 10 8 12zm0 0c0-7 2-12 8-15-1 8-3 12-8 15z',
  middle: 'M3 13 13 3h4v4L7 17H3z',
  bottom: 'M17 17H3l4-4h6V7l4-4z',
  support: 'M10 6 7 3h6zM2 6h5l3 4 3-4h5l-3 4h-3l-1 7h-2l-1-7H5z',
};
const laneIcon = l =>
  LANE_ICON[l] ? `<svg class="li" viewBox="0 0 20 20"><path d="${LANE_ICON[l]}"/></svg>` : '<i style="width:20px"></i>';
const isRegion = s => 'preg' in s.dataset || s.dataset.f == 'region';
function closeMenu() {
  const had = menu.contains(document.activeElement);
  menu.hidden = true;
  menuFor?.classList.remove('open');
  if (had) menuFor?.focus({ preventScroll: true });
  menuFor = null;
}
function markMenu(i) {
  menuAt = i;
  for (const b of menu.querySelectorAll('[data-mi]')) {
    b.classList.toggle('on', b.dataset.mi == i);
    if (b.dataset.mi == i) b.scrollIntoView({ block: 'nearest' });
  }
}
/** What the arrow keys walk through: everything the search left over */
const inList = () => [...menu.querySelectorAll('[data-mi]:not([hidden])')].map(b => +b.dataset.mi);
const stepMenu = d => {
  const L = inList(),
    to = L.indexOf(menuAt) + d;
  // Up and down stay in their column of a grid
  if (Math.abs(d) == 1) markMenu(L[(to + L.length) % L.length] ?? -1);
  else if (L[to] != null) markMenu(L[to]);
};
/** Shows only the champions that fit what is typed, best first. An empty search shows the usual list */
function findInMenu(q) {
  const box = menu.querySelector('.ml'),
    fits = match(q).map(String),
    all = [...box.children].sort((a, b) => a.dataset.mi - b.dataset.mi),
    of = b => menuFor.options[b.dataset.mi];
  for (const b of all) b.hidden = q.trim() ? !fits.includes(of(b).value) : 'more' in of(b).dataset;
  if (q.trim()) all.sort((a, b) => fits.indexOf(of(a).value) - fits.indexOf(of(b).value));
  box.append(...all);
  menu.querySelector('.none').hidden = inList().length > 0;
  markMenu(inList()[0] ?? -1);
}
function openMenu(s) {
  const names = isRegion(s) && REGION_NAMES(),
    tiles = names || s.dataset.f == 'tier';
  menuFor = s;
  s.classList.add('open');
  const list = [...s.options]
    .map(
      (o, i) =>
        `<button role="option" tabindex="-1" data-mi="${i}" ${'more' in o.dataset ? 'hidden' : ''} aria-selected="${o.selected}" ${names ? `title="${esc(names[o.value] ?? o.text)}" aria-label="${esc(names[o.value] ?? o.text)}"` : ''}>${s.dataset.f == 'tier' ? (o.value == 'all' ? ALL_RANKS : emblem(o.value, 32)) : s.dataset.lock ? laneIcon(o.value) : s.dataset.vs && o.value ? face(+o.value, 28) : ''}${names ? `${flag(o.value, 34)}<span>${o.value == 'all' ? X('All', 'Hepsi') : o.value.toUpperCase()}</span>` : `<span>${esc(o.text)}</span>${o.dataset.d ? `<small class="${cl(+o.dataset.d)}">${sg(+o.dataset.d)}</small>` : o.dataset.few ? `<small class="m">${o.dataset.few}</small>` : ''}`}</button>`,
    )
    .join('');
  const find = 'vs' in s.dataset;
  menu.innerHTML = find
    ? `<input type="search" autocomplete="off" spellcheck="false" placeholder="${X('Search a champion', 'Şampiyon ara')}" aria-label="${X('Search a champion', 'Şampiyon ara')}"><div class="ml">${list}</div><p class="none m" hidden>${X('No such champion', 'Böyle bir şampiyon yok')}</p>`
    : list;
  menu.classList.toggle('find', find);
  menu.classList.toggle('grid', !!tiles);
  menu.hidden = false;
  menu.style.minWidth = (tiles ? 0 : Math.max(s.offsetWidth, s.dataset.vs ? 240 : 130)) + 'px';
  const r = s.getBoundingClientRect(),
    down = innerHeight - r.bottom - 14,
    up = r.top - 14,
    below = down >= Math.min(menu.scrollHeight, 320) || down >= up;
  menu.style.minHeight = '';
  menu.style.maxHeight = Math.min(below ? down : up, 640) + 'px';
  menu.style.top = (below ? r.bottom + 6 : r.top - 6 - menu.offsetHeight) + 'px';
  menu.style.left =
    Math.max(8, Math.min(r.right > innerWidth * 0.7 ? r.right - menu.offsetWidth : r.left, innerWidth - menu.offsetWidth - 12)) + 'px';
  // A menu above its button must not shrink away from it while searching
  if (find && !below) menu.style.minHeight = menu.offsetHeight + 'px';
  markMenu(s.selectedIndex);
  if (find) menu.querySelector('input').focus({ preventScroll: true });
}
function chooseMenu(i) {
  const s = menuFor;
  closeMenu();
  // Choosing the lane that was only a guess confirms it
  if (!s || (s.selectedIndex == i && !(s.dataset.lock && !s.classList.contains('lk')))) return;
  s.selectedIndex = i;
  s.dispatchEvent(new Event('change', { bubbles: true }));
}
addEventListener('mousedown', e => {
  const s = e.target.closest('select');
  if (s) {
    e.preventDefault();
    s.focus();
    menuFor == s ? closeMenu() : openMenu(s);
  } else if (!e.target.closest('#menu')) closeMenu();
  else if (e.target.tagName != 'INPUT') e.preventDefault();
});
menu.addEventListener('input', e => findInMenu(e.target.value));
menu.addEventListener('click', e => {
  e.stopPropagation();
  const b = e.target.closest('[data-mi]');
  if (b) chooseMenu(+b.dataset.mi);
});
menu.addEventListener('mousemove', e => {
  const b = e.target.closest('[data-mi]');
  if (b && +b.dataset.mi != menuAt) markMenu(+b.dataset.mi);
});
addEventListener(
  'keydown',
  e => {
    const typing = menuFor && menu.contains(e.target),
      s = typing ? menuFor : e.target.closest?.('select');
    if (!s) return;
    if (!menuFor) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        openMenu(s);
      }
      return;
    }
    if (e.key == 'Tab') return closeMenu();
    // The search field keeps every key that is not for the list
    if (typing && !['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) return e.stopPropagation();
    e.preventDefault();
    e.stopPropagation();
    const row = menu.classList.contains('grid') ? 4 : 1;
    if (e.key == 'ArrowDown') stepMenu(row);
    else if (e.key == 'ArrowUp') stepMenu(-row);
    else if (e.key == 'ArrowRight' || e.key == 'ArrowLeft') row > 1 && stepMenu(e.key == 'ArrowRight' ? 1 : -1);
    else if (e.key == 'Enter' || e.key == ' ') inList().includes(menuAt) && chooseMenu(menuAt);
    else if (e.key == 'Escape') closeMenu();
    else if (e.key.length == 1) {
      // Type to jump, like a normal list
      menuText = Date.now() - menuTyped > 700 ? e.key : menuText + e.key;
      menuTyped = Date.now();
      const i = [...menu.querySelectorAll('[data-mi]')].findIndex(b => norm(b.textContent).startsWith(norm(menuText)));
      if (i >= 0) markMenu(i);
    }
  },
  true,
);
addEventListener('resize', closeMenu);
addEventListener('scroll', closeMenu, { passive: true });
