// Self-update. Every release carries update.json: { version, notes, files: { name: base64 } }
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { get } from './sources.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const HOUR = 3600e3;
const UPDATE_URL = 'https://github.com/magef1x/feather/releases/latest/download/update.json';
export const VERSION = JSON.parse(await fs.readFile(new URL('./package.json', import.meta.url), 'utf8')).version;

let release = { at: 0 };
export const newer = (a, b) => {
  const [x, y] = [a, b].map(v => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};
export async function checkUpdate(force) {
  if (force || Date.now() - release.at > 6 * HOUR) {
    const j = await (await get(UPDATE_URL)).json();
    if (!/^\d+\.\d+\.\d+$/.test(j.version)) throw new Error('The update file is not valid');
    release = { at: Date.now(), ...j };
  }
  return { current: VERSION, latest: release.version, notes: release.notes, available: newer(release.version, VERSION) };
}
// Only plain file names: an update can never write outside Feather's own folder
export const validNames = names =>
  ['server.mjs', 'index.html', 'package.json'].every(n => names.includes(n)) && names.every(n => /^\w[\w-]*(\.\w+)?$/.test(n));
let updating = false;
export async function applyUpdate() {
  if (updating) throw new Error('An update is already running');
  if (await fs.stat(path.join(DIR, '.git')).catch(() => null)) throw new Error('This copy is a git clone. Run git pull instead');
  updating = true;
  try {
    const { available } = await checkUpdate(true);
    if (!available) throw new Error('Feather is already up to date');
    const names = Object.keys(release.files);
    if (!validNames(names)) throw new Error('The update file is not valid');
    const tmp = path.join(DIR, 'cache', 'update'),
      old = path.join(DIR, 'cache', 'previous');
    for (const d of [tmp, old]) {
      await fs.rm(d, { recursive: true, force: true });
      await fs.mkdir(d, { recursive: true });
    }
    for (const n of names) await fs.writeFile(path.join(tmp, n), Buffer.from(release.files[n], 'base64'));
    // Refuse a broken download before touching the installed files
    for (const n of names) if (/\.m?js$/.test(n)) await promisify(execFile)(process.execPath, ['--check', path.join(tmp, n)]);
    const had = [];
    for (const n of names)
      if (
        await fs.copyFile(path.join(DIR, n), path.join(old, n)).then(
          () => true,
          () => false,
        )
      )
        had.push(n);
    try {
      for (const n of names) await fs.copyFile(path.join(tmp, n), path.join(DIR, n));
    } catch (e) {
      for (const n of had) await fs.copyFile(path.join(old, n), path.join(DIR, n)).catch(() => {});
      throw e;
    }
    return { version: release.version };
  } finally {
    updating = false;
  }
}
