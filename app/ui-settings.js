// Settings page and updates
let keyError = '',
  upd = null,
  ver = '',
  ustate = '';
async function checkUpd() {
  upd = (await ask('update')).data;
  return upd;
}
function settingsView() {
  const o = (k, list) =>
      `<select data-s="${k}" id="s-${k}">${list.map(([v, t]) => `<option value="${v}" ${v == S[k] ? 'selected' : ''}>${t}</option>`).join('')}</select>`,
    line = (k, t, d, c) => `<div class="opt-row"><label for="s-${k}">${t}${d ? `<span class="m">${d}</span>` : ''}</label>${c}</div>`;
  app.innerHTML = `<div class="settings"><h1>${X('Settings', 'Ayarlar')}</h1>
 ${line(
   'lang',
   X('Language', 'Dil'),
   '',
   o('lang', [
     ['en_US', 'English'],
     ['tr_TR', 'Türkçe'],
   ]),
 )}
 ${line(
   'start',
   X('Open in', 'Açılış modu'),
   '',
   o('start', [
     ['home', X('Home', 'Ana sayfa')],
     ['solo', 'Solo Q'],
     ['comp', 'Competitive'],
   ]),
 )}
 ${line(
   'opp',
   X('Lane opponent weight', 'Koridor rakibinin ağırlığı'),
   X('For Solo Q. The same as the others predicted real games best', 'Solo Q için. Gerçek maçları en iyi, diğerleriyle eşit sayınca bildi'),
   o('opp', [
     [1, X('Same as others', 'Diğerleriyle eşit')],
     [1.5, TR ? '1,5×' : '1.5×'],
     [2, '2×'],
     [3, '3×'],
   ]),
 )}
 ${riotRow()}
 ${isTester() ? line('lobby', X('Read champion select (test, WIP)', 'Şampiyon seçimini oku (test, WIP)'), X('Fills in your lane, picks and bans from the League client. Only reads, never clicks. Works on kraugel irl#11111 only', 'Koridorunu, pickleri ve banları LoL istemcisinden doldurur. Sadece okur, tıklamaz. Yalnızca kraugel irl#11111 hesabında çalışır'), `<input type="checkbox" id="s-lobby" data-s="lobby" ${S.lobby ? 'checked' : ''}>`) : ''}
 ${line('rec', X('Note my games', 'Maçlarımı not et'), X('Shows a game the moment it ends, before OP.GG has it. Feather has to be open while you play', 'Maç biter bitmez gösterir, OP.GG’yi beklemez. Oynarken Feather açık olmalı'), `<input type="checkbox" id="s-rec" data-s="rec" ${S.rec ? 'checked' : ''}>`)}
 ${line('own', X('My champions in suggestions', 'Önerilerde benim şampiyonlarım'), X('Marks your pool and shows your own win rate. Never changes the order', 'Havuzunu işaretler, kendi kazanma oranını gösterir. Sıralamayı değiştirmez'), `<input type="checkbox" id="s-own" data-s="own" ${S.own ? 'checked' : ''}>`)}
 ${line(
   'size',
   X('Size', 'Boyut'),
   X('Makes everything smaller or larger', 'Her şeyi küçültür ya da büyütür'),
   o('size', [
     [0.85, X('Smallest', 'En küçük')],
     [0.92, X('Small', 'Küçük')],
     [1, X('Normal', 'Normal')],
     [1.12, X('Large', 'Büyük')],
     [1.25, X('Largest', 'En büyük')],
   ]),
 )}
 ${line(
   'skin',
   X('Champion skins', 'Şampiyon skinleri'),
   X('How champions look on the home page and on their own pages', 'Şampiyonların ana sayfadaki ve kendi sayfalarındaki görünüşü'),
   o('skin', [
     ['new', X('Newest', 'En yeni')],
     ['mix', X('Random from the last three', 'Son üçünden rastgele')],
     ['off', X('Classic', 'Klasik')],
   ]),
 )}
 ${line(
   'winter',
   X('Winter look', 'Kış modu'),
   X('Snow and cold colors. Automatic means December to February', 'Kar ve soğuk renkler. Otomatik, aralık–şubat demek'),
   o('winter', [
     ['auto', X('Automatic', 'Otomatik')],
     ['on', X('Always', 'Her zaman')],
     ['off', X('Off', 'Kapalı')],
   ]),
 )}
 ${line('fx', X('Background effects', 'Arka plan efektleri'), X('A blurred color wash behind every page except the draft', 'Draft dışındaki sayfaların arkasında bulanık renkler'), `<input type="checkbox" id="s-fx" data-s="fx" ${S.fx ? 'checked' : ''}>`)}
 ${line(
   'key',
   X('Show or hide with a key', 'Tuşla aç, kapat'),
   keyError
     ? `<span class="b">${esc(err(keyError))}</span>`
     : X('Works while League is open. Use borderless mode in game', 'LoL açıkken de çalışır. Oyunda kenarlıksız modu kullan'),
   o('key', [['', X('Off', 'Kapalı')], ...['F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'Insert', 'Home'].map(k => [k, k])]),
 )}
 ${line('top', X('Keep on top', 'Hep üstte tut'), X('Feather stays above the League client during champion select', 'Şampiyon seçiminde Feather istemcinin üstünde kalır'), `<input type="checkbox" id="s-top" data-s="top" ${S.top ? 'checked' : ''}>`)}
 ${line('clear', X('Saved statistics', 'Kayıtlı istatistikler'), X('Refreshed every 3 hours on their own', '3 saatte bir kendiliğinden yenilenir'), `<button class="btn" id="s-clear" data-refresh>${X('Refresh now', 'Şimdi yenile')}</button>`)}
 <div id="lists"></div>
 <h2>${X('Updates', 'Güncellemeler')}</h2>
 ${line('auto', X('Check when Feather opens', 'Feather açılınca kontrol et'), X('Asks GitHub for the latest version', 'Son sürümü GitHub’a sorar'), `<input type="checkbox" id="s-auto" data-s="auto" ${S.auto ? 'checked' : ''}>`)}
 <div class="opt-row ver"><div>${X('Version', 'Sürüm')} ${esc(ver)}<span class="m" role="status">${esc(ustate || (upd ? (upd.available ? X(`Version ${upd.latest} is available`, `${upd.latest} sürümü çıktı`) : X('You have the latest version', 'En güncel sürümü kullanıyorsun')) : ''))}</span>${upd?.available && upd.notes ? `<p class="m notes">${esc(upd.notes)}</p>` : ''}</div>${upd?.available ? `<button class="btn main" data-update>${X('Update and restart', 'Güncelle ve yeniden başlat')}</button>` : `<button class="btn" data-check>${X('Check for updates', 'Güncellemeleri kontrol et')}</button>`}</div>
 <h2>${X('About the data', 'Veriler hakkında')}</h2><p class="m">${X('Statistics: Lolalytics and OP.GG. Pro drafts: Leaguepedia, CC BY-SA 3.0. Patch notes: League of Legends Wiki, CC BY-SA 4.0. Names and images: Riot Games. Feather is not endorsed by any of them.', 'İstatistikler: Lolalytics ve OP.GG. Profesyonel draftlar: Leaguepedia, CC BY-SA 3.0. Yama notları: League of Legends Wiki, CC BY-SA 4.0. İsimler ve görseller: Riot Games. Feather bunların hiçbiri tarafından desteklenmiyor.')}</p></div>`;
  listsView();
}
/** Everything with a star in one place: your champions and the players you saved */
function listsView() {
  const box = $('#lists');
  if (!box) return;
  const out = X('Click to remove', 'Çıkarmak için tıkla');
  box.innerHTML = `<h2>${X('My pool', 'Havuzum')}</h2><p class="m">${X('The champions you play. The My pool button in a draft suggests only these. Leave it empty if you do not need it.', 'Oynadığın şampiyonlar. Drafttaki Havuzum butonu sadece bunları önerir. İşine yaramıyorsa boş bırak.')}</p>
 <div class="list">${S.pool.map(id => `<button data-star="${id}" title="${out}">${face(id, 30)}${esc(nm(id))}<i>×</i></button>`).join('')}<div class="find"><input id="i-pool" autocomplete="off" placeholder="${X('Add a champion', 'Şampiyon ekle')}" aria-label="${X('Add a champion to my pool', 'Havuzuma şampiyon ekle')}"><div class="drop" id="d-pool"></div></div></div>
 <h2>${X('Saved players', 'Kayıtlı oyuncular')}</h2><p class="m">${X('Players you marked with Save on their profile. They are on the home page.', 'Profilinde Kaydet’e bastığın oyuncular. Ana sayfada çıkarlar.')}</p>
 <div class="list">${S.favs.map((p, i) => `<button data-unfav="${i}" title="${out}">${icon(p.icon, 30)}${esc(p.name)}<span class="m">${p.region.toUpperCase()}</span><i>×</i></button>`).join('') || `<span class="m">${X('Nobody yet', 'Henüz kimse yok')}</span>`}</div>`;
  finder($('#i-pool'), $('#d-pool'), id => {
    if (!S.pool.includes(id)) S.pool = [...S.pool, id];
    save();
    listsView();
    $('#i-pool').focus();
  });
}
async function doCheck() {
  ustate = X('Checking…', 'Kontrol ediliyor…');
  settingsView();
  try {
    await checkUpd();
    ustate = '';
  } catch (e) {
    ustate = e.message;
  }
  if (route().a[0] == 'settings') {
    chrome();
    settingsView();
  }
}
async function doUpdate() {
  const b = $('[data-update]');
  b.disabled = true;
  ustate = X('Installing… Feather will reopen on its own', 'Kuruluyor… Feather kendiliğinden yeniden açılacak');
  $('.settings [role=status]').textContent = ustate;
  try {
    await ask('install');
  } catch (e) {
    ustate = e.message;
    settingsView();
  }
}
app.addEventListener('change', async e => {
  const k = e.target.dataset.s;
  if (!k) return;
  S[k] = e.target.type == 'checkbox' ? e.target.checked : k == 'opp' || k == 'size' ? +e.target.value : e.target.value;
  save();
  document.body.classList.toggle('lite', !S.fx);
  winter();
  backend.onTop(S.top);
  backend.zoom(S.size);
  backend.watch(S.rec);
  if (k == 'key') {
    keyError = '';
    await backend.hotkey(S.key).catch(e => (keyError = String(e)));
    settingsView();
  }
  if (k == 'lang') {
    await loadMeta();
    render();
  }
});
