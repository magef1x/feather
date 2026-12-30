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

test('a mixed build follows the enemies, and small samples barely move it', () => {
  const mix = new Function(read('app/ui-mix.js') + ';return mixBuild')();
  const data = (n, treads, zhonya) => ({
    header: { n },
    boots: [
      [3020, 53, 0, n * (1 - treads)],
      [3111, 53, 0, n * treads],
    ],
    items: [
      [],
      [],
      [
        [3157, 55, 0, n * zhonya],
        [3089, 55, 0, n * (1 - zhonya)],
      ],
      [],
      [],
    ],
  });
  const G = data(100000, 0.3, 0.4);
  assert.equal(mix(G, [data(5000, 0.3, 0.4)], false).boots, 3020);
  // No single enemy makes Mercury's Treads the usual choice, but together they do
  assert.equal(mix(G, [data(5000, 0.42, 0.4)], false).boots, 3020);
  assert.equal(mix(G, [data(5000, 0.42, 0.4), data(5000, 0.42, 0.4)], false).boots, 3111);
  assert.equal(mix(G, [data(5000, 0.3, 0.55)], false).later[0], 3157);
  assert.equal(mix(G, [data(200, 0.9, 0.9)], false), null);
});
