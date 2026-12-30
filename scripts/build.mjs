// Builds the release files: dist/Feather (zipped by the workflow), dist/update.json and dist/notes.md
import fs from 'node:fs';

const FILES = [
  'server.mjs',
  'sources.mjs',
  'update.mjs',
  'index.html',
  'style.css',
  'icon.svg',
  ...fs.readdirSync('.').filter(f => /^ui-.*\.js$/.test(f)),
  'Feather.bat',
  'package.json',
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
];
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const tag = process.argv[2];
if (tag && tag !== 'v' + version) throw new Error(`Tag ${tag} does not match package.json version ${version}`);

const notes = fs
  .readFileSync('CHANGELOG.md', 'utf8')
  .split(/^## /m)
  .find(s => s.startsWith(version + '\n'))
  ?.slice(version.length)
  .trim();
if (!notes) throw new Error(`CHANGELOG.md has no section for ${version}`);

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/Feather', { recursive: true });
const files = {};
for (const f of FILES) {
  let data = fs.readFileSync(f);
  if (f.endsWith('.bat')) data = Buffer.from(data.toString().replace(/\r?\n/g, '\r\n'));
  fs.writeFileSync('dist/Feather/' + f, data);
  files[f] = data.toString('base64');
}
fs.writeFileSync('dist/update.json', JSON.stringify({ version, notes, files }));
fs.writeFileSync('dist/notes.md', notes + '\n');
console.log('Built', version);
