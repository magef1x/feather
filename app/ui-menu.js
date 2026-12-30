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
const flag = (r, w = 28) =>
  r == 'all' ? `<i style="width:${w}px"></i>` : `<img src="/flags/${esc(r)}.png" width="${w}" height="${(w * 3) / 4}" alt="">`;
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
  menu.hidden = true;
  menuFor?.classList.remove('open');
  menuFor = null;
}
function markMenu(i) {
  menuAt = i;
  [...menu.children].forEach((b, k) => b.classList.toggle('on', k == i));
  menu.children[i]?.scrollIntoView({ block: 'nearest' });
}
function openMenu(s) {
  const names = isRegion(s) && REGION_NAMES();
  menuFor = s;
  s.classList.add('open');
  menu.innerHTML = [...s.options]
    .map(
      (o, i) =>
        `<button role="option" tabindex="-1" data-mi="${i}" aria-selected="${o.selected}">${s.dataset.f == 'tier' ? emblem(o.value, 30) : s.dataset.lock ? laneIcon(o.value) : s.dataset.vs && o.value ? face(+o.value, 28) : ''}${names ? `${flag(o.value)}<span>${names[o.value] ?? o.text}</span>${o.value == 'all' ? '' : `<small>${o.value.toUpperCase()}</small>`}` : `<span>${esc(o.text)}</span>${o.dataset.d ? `<small class="${cl(+o.dataset.d)}">${sg(+o.dataset.d)}</small>` : ''}`}</button>`,
    )
    .join('');
  menu.hidden = false;
  menu.style.minWidth = Math.max(s.offsetWidth, names ? 290 : s.dataset.vs ? 240 : s.dataset.f == 'tier' ? 200 : 130) + 'px';
  const r = s.getBoundingClientRect(),
    down = innerHeight - r.bottom - 14,
    up = r.top - 14,
    below = down >= Math.min(menu.scrollHeight, 320) || down >= up;
  menu.style.maxHeight = Math.min(below ? down : up, 640) + 'px';
  menu.style.top = (below ? r.bottom + 6 : r.top - 6 - menu.offsetHeight) + 'px';
  menu.style.left =
    Math.max(8, Math.min(r.right > innerWidth * 0.7 ? r.right - menu.offsetWidth : r.left, innerWidth - menu.offsetWidth - 12)) + 'px';
  markMenu(s.selectedIndex);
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
  else e.preventDefault();
});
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
    const s = e.target.closest?.('select');
    if (!s) return;
    const n = s.options.length;
    if (!menuFor) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        openMenu(s);
      }
      return;
    }
    if (e.key == 'Tab') return closeMenu();
    e.preventDefault();
    e.stopPropagation();
    if (e.key == 'ArrowDown') markMenu((menuAt + 1) % n);
    else if (e.key == 'ArrowUp') markMenu((menuAt + n - 1) % n);
    else if (e.key == 'Enter' || e.key == ' ') chooseMenu(menuAt);
    else if (e.key == 'Escape') closeMenu();
    else if (e.key.length == 1) {
      // Type to jump, like a normal list
      menuText = Date.now() - menuTyped > 700 ? e.key : menuText + e.key;
      menuTyped = Date.now();
      const i = [...menu.children].findIndex(b => norm(b.textContent).startsWith(norm(menuText)));
      if (i >= 0) markMenu(i);
    }
  },
  true,
);
addEventListener('resize', closeMenu);
addEventListener('scroll', closeMenu, { passive: true });
