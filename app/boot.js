// Connects the page to the installed app, or to the development server when opened in a browser.
import { connect } from './backend.js';

const tauri = window.__TAURI__?.core;
let native;
if (tauri) {
  const call = (cmd, args) => tauri.invoke(cmd, args);
  native = {
    version: await call('version'),
    http: (url, body, key) => call('http', { url, body, key }),
    live: () => call('live'),
    lobby: () => call('lobby'),
    watch: on => call('watch', { on }),
    played: () => call('played'),
    checkUpdate: () => call('check_update'),
    installUpdate: () => call('install_update'),
    onTop: on => call('on_top', { on }),
    hotkey: key => call('hotkey', { key }),
    trayText: (open, quit) => call('tray_text', { open, quit }),
    zoom: scale => call('zoom', { scale }),
  };
  document.body.classList.add('native');
  document.querySelector('#bar').hidden = false;
  for (const b of ['min', 'max', 'close']) document.querySelector('#w-' + b).onclick = () => call('window_button', { button: b });
  addEventListener('contextmenu', e => e.target.closest('input') || e.preventDefault());
} else {
  const post = async (path, body) => {
    const r = await fetch(path, { method: 'POST', headers: { 'x-feather': '1' }, body: JSON.stringify(body ?? null) });
    const j = await r.json();
    if (j.error) throw j.error;
    return j.ok;
  };
  native = {
    version: await post('/native/version'),
    http: (url, body, key) => post('/native/http', { url, body, key }),
    live: () => post('/native/live'),
    lobby: () => post('/native/lobby'),
    watch: on => post('/native/watch', on),
    played: () => post('/native/played'),
    checkUpdate: async () => {
      throw 'Updates work in the installed app';
    },
    onTop: () => {},
    hotkey: async () => {},
    trayText: () => {},
    zoom: () => {},
  };
}
window.backend = connect(native);
start();
