// Settings page and updates
let upd = null,
  ver = '',
  ustate = '';
const post = async u => {
  const j = await fetch(u, { method: 'POST', headers: { 'x-feather': '1' } }).then(
    r => r.json(),
    () => {
      throw Error(X('The Feather server is not running. Start it again', 'Panel sunucusu kapalı. Feather’ı yeniden aç'));
    },
  );
  if (j.error) throw Error(err(j.error));
  return j.data;
};
async function checkUpd(fresh) {
  const j = await fetch('/api/update' + (fresh ? '?fresh=1' : '')).then(r => r.json());
  if (j.error) throw Error(err(j.error));
  upd = j.data;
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
   'weight',
   X('Lane opponent weight', 'Koridor rakibinin ağırlığı'),
   X('How much your own matchup matters in Solo Q', 'Solo Q’da kendi eşleşmen ne kadar önemli olsun'),
   o('weight', [
     [1, X('Same as others', 'Diğerleriyle eşit')],
     [1.5, TR ? '1,5×' : '1.5×'],
     [2, '2×'],
     [3, '3×'],
   ]),
 )}
 ${line('lite', X('Reduce effects', 'Efektleri azalt'), X('Turns off the blurred background. Easier on the graphics card while you play', 'Bulanık arka planı kapatır, oyun oynarken ekran kartını rahatlatır'), `<input type="checkbox" id="s-lite" data-s="lite" ${S.lite ? 'checked' : ''}>`)}
 ${line('clear', X('Saved statistics', 'Kayıtlı istatistikler'), X('Refreshed every 3 hours on their own', '3 saatte bir kendiliğinden yenilenir'), `<button class="btn" id="s-clear" data-refresh>${X('Refresh now', 'Şimdi yenile')}</button>`)}
 <h2>${X('Updates', 'Güncellemeler')}</h2>
 ${line('auto', X('Check when Feather opens', 'Feather açılınca kontrol et'), X('Asks GitHub for the latest version', 'Son sürümü GitHub’a sorar'), `<input type="checkbox" id="s-auto" data-s="auto" ${S.auto ? 'checked' : ''}>`)}
 <div class="opt-row"><div>${X('Version', 'Sürüm')} ${esc(ver)}<span class="m" role="status">${esc(ustate || (upd ? (upd.available ? X(`Version ${upd.latest} is available`, `${upd.latest} sürümü çıktı`) : X('You have the latest version', 'En güncel sürümü kullanıyorsun')) : ''))}</span>${upd?.available && upd.notes ? `<p class="m notes">${esc(upd.notes)}</p>` : ''}</div>${upd?.available ? `<button class="btn main" data-update>${X('Update and restart', 'Güncelle ve yeniden başlat')}</button>` : `<button class="btn" data-check>${X('Check for updates', 'Güncellemeleri kontrol et')}</button>`}</div></div>`;
}
async function doCheck() {
  ustate = X('Checking…', 'Kontrol ediliyor…');
  settingsView();
  try {
    await checkUpd(1);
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
  ustate = X('Installing…', 'Kuruluyor…');
  $('.settings [role=status]').textContent = ustate;
  try {
    const { version } = await post('/api/update');
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 500));
      try {
        if ((await fetch('/api/version').then(r => r.json())).data.version == version) return location.reload();
      } catch {}
    }
    throw Error(X('Installed. Close Feather and open it again to finish', 'Kuruldu. Bitirmek için Feather’ı kapatıp yeniden aç'));
  } catch (e) {
    ustate = e.message;
    settingsView();
  }
}
app.addEventListener('change', async e => {
  const k = e.target.dataset.s;
  if (!k) return;
  S[k] = e.target.type == 'checkbox' ? e.target.checked : k == 'weight' ? +e.target.value : e.target.value;
  save();
  document.body.classList.toggle('lite', S.lite);
  if (k == 'lang') {
    await loadMeta();
    render();
  }
});
