// Connects the page to the installed app, or to the development server when opened in a browser.
import { connect } from './backend.js';

const tauri = window.__TAURI__?.core;
let native;
if (tauri) {
  const call = (cmd, args) => tauri.invoke(cmd, args);
  native = {
    version: await call('version'),
    http: (url, body) => call('http', { url, body }),
    live: () => call('live'),
    checkUpdate: () => call('check_update'),
    installUpdate: () => call('install_update'),
    onTop: on => call('on_top', { on }),
    hotkey: key => call('hotkey', { key }),
    openProfile: (region, name, tag) => call('open_profile', { region, name, tag }),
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
    http: (url, body) => post('/native/http', { url, body }),
    live: () => post('/native/live'),
    checkUpdate: async () => {
      throw 'Updates work in the installed app';
    },
    onTop: () => {},
    hotkey: async () => {},
    openProfile: (region, name, tag) => window.open(`https://op.gg/lol/summoners/${region}/${encodeURIComponent(name + '-' + tag)}`),
  };
}
window.backend = connect(native);
start();
