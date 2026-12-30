import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('every file the page names exists', () => {
  for (const [, f] of read('app/index.html').matchAll(/(?:src|href)="\/([\w./-]+)"/g))
    assert.ok(fs.existsSync(new URL('../app/' + f, import.meta.url)), f);
});

test('no inline handlers, which the security rules would block', () => {
  for (const f of fs.readdirSync(new URL('../app', import.meta.url)).filter(f => /\.(js|html)$/.test(f)))
    assert.doesNotMatch(read('app/' + f), /\son(click|error|load|change)="/, f);
});

test('versions match', () => {
  const { version } = JSON.parse(read('package.json'));
  assert.match(read('src-tauri/Cargo.toml'), new RegExp(`^version = "${version}"`, 'm'));
  assert.ok(read('CHANGELOG.md').includes(`## ${version}\n`), 'CHANGELOG.md needs a section for ' + version);
});
