// Patch notes, and the recent changes shown on champion pages. Text comes from the League of Legends Wiki
const wikiName = id => (M.champs[id].i == 'Nunu' ? 'Nunu' : M.champs[id].n);

/** Reads "heading, then nested list" blocks into { title, champ, groups: [{ name, lines }] }. Only plain text is kept. */
function wikiBlocks(root) {
  const text = n => n.textContent.replace(/\s+/g, ' ').trim(),
    out = [];
  for (const dt of root.querySelectorAll('dl > dt')) {
    const list = dt.closest('dl').nextElementSibling;
    if (list?.tagName != 'UL') continue;
    const groups = [];
    for (const li of list.children) {
      if (li.querySelector(':scope > span .skin-icon, :scope > .skin-icon')) continue;
      const inner = li.querySelector(':scope > ul'),
        lines = inner ? [...inner.querySelectorAll('li')].filter(x => !x.querySelector('ul')).map(text) : [text(li)];
      if (inner) inner.remove();
      const name = inner ? text(li) : '';
      if (lines.some(Boolean)) groups.push({ name, lines: lines.filter(Boolean) });
    }
    if (groups.length)
      out.push({ title: text(dt), champ: champByName(dt.querySelector('[data-champion]')?.dataset.champion || ''), groups });
  }
  return out;
}
const wikiPage = html => new DOMParser().parseFromString(html, 'text/html');

/** buff, nerf, mixed or none, judged from the wording. Lower cooldowns and costs count as good. */
function verdict(groups) {
  let good = 0,
    bad = 0;
  for (const l of groups.flatMap(g => g.lines)) {
    if (/bug fix|tooltip|visual|sound|vfx|sfx/i.test(l)) continue;
    const up = /\bincreased\b/i.test(l),
      down = /\b(reduced|decreased|lowered)\b/i.test(l);
    if (up == down) continue;
    up != /cooldown|cost|cast time|recharge|delay|charge time|wind ?up/i.test(l.split(/\b(?:increased|reduced|decreased|lowered)\b/i)[0])
      ? good++
      : bad++;
  }
  return good && bad ? 'mixed' : good ? 'buff' : bad ? 'nerf' : '';
}
const vtag = v =>
  v
    ? `<em class="tg" style="--c:var(--${{ buff: 'good', nerf: 'bad', mixed: 'mix' }[v]})">${{ buff: X('Buff', 'Güçlendi'), nerf: X('Nerf', 'Zayıfladı'), mixed: X('Adjusted', 'Değişti') }[v]}</em>`
    : '';
const changes = groups =>
  groups
    .map(g => `<div class="chg">${g.name ? `<b>${esc(g.name)}</b>` : ''}${g.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>`)
    .join('');

async function patchView(my, want) {
  const [maj, min] = M.v.split('.').map(Number),
    list = [];
  // Riot numbers patches by year since 2025 while the game files kept counting: 16.24 is patch 26.24
  for (let a = maj + 10, b = min; list.length < 10; b--) {
    if (b < 1) {
      a--;
      b = 24;
    }
    list.push(a + '.' + String(b).padStart(2, '0'));
  }
  const v = list.includes(want) ? want : list[0];
  if ($('#pv')?.dataset.v != v) app.innerHTML = `<p class="m" style="padding:60px 0">${X('Loading…', 'Yükleniyor…')}</p>`;
  const r = await ask('patch/' + v);
  if (my != seq) return;
  const doc = wikiPage(r.data),
    sections = [];
  // Walk the page top to bottom, giving each block the heading above it
  const holder = doc.createElement('div');
  let head = '';
  const flush = () => {
    const b = wikiBlocks(holder);
    if (b.length && !/cosmetic|client/i.test(head)) sections.push({ head, blocks: b });
    holder.replaceChildren();
  };
  for (const n of [...(doc.querySelector('.mw-parser-output')?.children || [])]) {
    const h = n.matches('.mw-heading') ? n.textContent.trim() : '';
    if (h) {
      flush();
      head = h;
    } else holder.append(n);
  }
  flush();
  const champs = sections.find(s => s.head == 'Champions');
  if (champs) champs.blocks.sort((a, b) => S.pool.includes(b.champ) - S.pool.includes(a.champ));
  const lead = champs?.blocks.find(b => b.champ)?.champ;
  if (lead) ambc(lead);
  const LABEL = { Champions: X('Champions', 'Şampiyonlar'), Items: X('Items', 'Eşyalar'), Runes: X('Runes', 'Rünler') };
  app.innerHTML = `<div id="pv" data-v="${v}"><div class="row wrap" style="margin:14px 0"><h1 style="font-size:34px">${X('Patch', 'Yama')} ${v}</h1><select class="btn end" data-patch aria-label="${X('Patch', 'Yama')}">${list.map(x => `<option ${x == v ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
 ${
   sections
     .map(
       s =>
         `<h2 style="margin:26px 0 12px">${LABEL[s.head] || esc(s.head)}</h2><div class="pn">${s.blocks
           .map(
             b =>
               `<div class="panel"><div class="row" style="margin-bottom:10px">${b.champ ? `<a class="row" href="${link(b.champ)}">${face(b.champ, 40)}<h3>${esc(nm(b.champ))}</h3></a>` : `<h3>${esc(b.title)}</h3>`}${S.pool.includes(b.champ) ? `<span title="${X('In my pool', 'Havuzumda')}">★</span>` : ''}<span class="end">${vtag(verdict(b.groups))}</span></div>${changes(b.groups)}</div>`,
           )
           .join('')}</div>`,
     )
     .join('') || `<p class="m">${X('No gameplay changes listed for this patch.', 'Bu yamada oynanış değişikliği yok.')}</p>`
 }
 ${wikiCredit}${sorry(r)}</div>`;
}
const wikiCredit = `<p class="m" style="font-size:13px;margin-top:18px">League of Legends Wiki, CC BY-SA 4.0</p>`;

async function champHistory(id) {
  const box = $('#hist');
  if (!box) return;
  try {
    const r = await ask('history/' + wikiName(id)),
      L = wikiBlocks(wikiPage(r.data))
        .filter(b => /^V\d+\.\d+/.test(b.title))
        .slice(0, 12);
    if (!box.isConnected) return;
    box.innerHTML = L.length
      ? L.map(
          (b, i) =>
            `<details ${i ? '' : 'open'}><summary class="row"><b>${esc(b.title.replace(/^V/, ''))}</b>${vtag(verdict(b.groups))}<span class="m nm">${esc(
              b.groups
                .map(g => g.name)
                .filter(Boolean)
                .join(', '),
            )}</span></summary>${changes(b.groups)}</details>`,
        ).join('') + wikiCredit
      : `<p class="m">${X('No recorded changes.', 'Kayıtlı değişiklik yok.')}</p>`;
  } catch (e) {
    if (box.isConnected) box.innerHTML = `<p class="m">${esc(e.message)}</p>`;
  }
}
app.addEventListener('change', e => {
  if ('patch' in e.target.dataset) location.hash = '#/patch/' + e.target.value;
});
