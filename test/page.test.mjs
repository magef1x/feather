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

test('comparing two teams gives the opposite answer when they change sides', () => {
  const run = new Function(
    'LS',
    'shrink',
    'needs',
    read('app/ui-teams.js').split('/** What stands out')[0] + ';return { duelMath, spread }',
  )(
    ['top', 'jungle'],
    x => (x ? (x[3] * x[5]) / (x[5] + 2000) : 0),
    () => null,
  );
  const champ = (id, lane, wr, foe, foeLane, d) => ({
    id,
    lane,
    d: { header: { wr, avgWr: 51 }, enemy: { [foeLane]: [[foe, 0, 0, d, 0, 2000]] } },
    team: {},
  });
  const a = champ(1, 'top', 53, 2, 'top', 3),
    b = champ(2, 'top', 52, 1, 'top', -2),
    x = run.duelMath({ us: [a], them: [b] }),
    y = run.duelMath({ us: [b], them: [a] });
  assert.equal(x.champs, 1);
  assert.equal(x.fights, 1.25);
  assert.equal(y.total, -x.total);
  // A lane that was set by hand wins over what is usual
  assert.deepEqual(
    run.spread(
      [1, 2],
      [
        { top: 90, jungle: 10 },
        { top: 80, jungle: 20 },
      ],
      {},
    ),
    ['top', 'jungle'],
  );
  assert.deepEqual(
    run.spread(
      [1, 2],
      [
        { top: 90, jungle: 10 },
        { top: 80, jungle: 20 },
      ],
      { 1: 'jungle' },
    ),
    ['jungle', 'top'],
  );
});
