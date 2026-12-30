// Collects the files of a release in dist/: the installer, its signature and latest.json, which installed copies read to update.
// Usage: node scripts/release.mjs <folder with the built installer>
import fs from 'node:fs';
import path from 'node:path';

const from = process.argv[2];
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const notes = fs
  .readFileSync('CHANGELOG.md', 'utf8')
  .split(/^## /m)
  .find(s => s.startsWith(version + '\n'))
  .slice(version.length)
  .trim();
const setup = fs.readdirSync(from).find(f => f.includes(version) && f.endsWith('-setup.exe'));
if (!setup) throw new Error(`No installer for ${version} in ${from}`);

const name = 'Feather-setup.exe';
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist');
fs.copyFileSync(path.join(from, setup), path.join('dist', name));
const signature = fs.readFileSync(path.join(from, setup + '.sig'), 'utf8');
// Installed copies refuse an update signed with any other key, so stop here instead of publishing one
const keyId = text => Buffer.from(Buffer.from(text, 'base64').toString().split('\n')[1], 'base64').subarray(2, 10).toString('hex');
const { pubkey } = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8')).plugins.updater;
if (keyId(signature) !== keyId(pubkey)) throw new Error('This installer was signed with a different key than the app expects');
const url = `https://github.com/magef1x/feather/releases/download/v${version}/${name}`;
fs.writeFileSync(
  'dist/latest.json',
  JSON.stringify({ version, notes, pub_date: new Date().toISOString(), platforms: { 'windows-x86_64': { signature, url } } }, null, 2),
);
fs.writeFileSync('notes.md', notes + '\n');
console.log('Ready:', fs.readdirSync('dist').join(', '));
