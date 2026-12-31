import test from 'node:test';
import assert from 'node:assert/strict';
import * as olymps from '../app/olymps.js';

const T = Date.parse('2026-12-31T00:00:00Z');
const row = (champ, r, k, d, a, cs, min) =>
  `<div data-partie="true"><img src="/_next/image?url=https%3A%2F%2Fddragon.leagueoflegends.com%2Fcdn%2F16.13.1%2Fimg%2Fchampion%2F${champ}.png&amp;w=96"/><div>${champ}<!-- --> <span>${r}</span></div><div>${k}<!-- -->/<span>${d}</span>/<!-- -->${a}<!-- --> · ${cs} CS<!-- --> · ${min} min<!-- --> · Rift</div></div>`;
const page = (rows, rank = 'DIAMOND IV<!-- --> · 30 LP</div><div>EUW1</div><div>49<!-- -->W <!-- -->31<!-- -->L<span>') =>
  `<title>x — DIAMOND I</title><div>${rank}</div>${rows.join('')}`;
const game = (id, h, k, d, a, cs, min) => ({
  id,
  created_at: new Date(T + h * 36e5).toISOString(),
  game_length_second: min * 60 + 20,
  participants: [{ champion_id: 1, stats: { kill: k, death: d, assist: a, minion_kill: cs - 5, neutral_minion_kill: 5 } }],
});

test('a player page gives the rank and the games', () => {
  const o = olymps.parse(page([row('Chogath', 'Victory', 4, 1, 6, 226, 23)]));
  assert.deepEqual(o.rank, { tier: 'DIAMOND', division: 4, lp: 30, win: 49, lose: 31 });
  assert.deepEqual(o.games, [{ champ: 'Chogath', win: true, kill: 4, death: 1, assist: 6, cs: 226, min: 23 }]);
  assert.equal(olymps.parse('<p>Unranked</p>').rank, null);
  // One unreadable row makes the order useless
  assert.deepEqual(olymps.parse(page([row('Chogath', 'Victory', 4, 1, 6, 226, 23), '<div data-partie="true">new</div>'])).games, []);
});

test('missing games land between the games both sites know', () => {
  const G = [game('c', 9, 1, 1, 1, 100, 30), game('b', 6, 2, 2, 2, 100, 30), game('a', 1, 3, 3, 3, 100, 30)],
    m = (k, champ = 'Lillia') => ({ champ, win: true, kill: k, death: k, assist: k, cs: 100, min: 30 }),
    ids = L => olymps.addGames(G, L).map(g => (g.part ? 'new' : g.id));
  assert.deepEqual(ids([m(8), m(1), m(2), m(7), m(3), m(6)]), ['new', 'c', 'b', 'new', 'a']);
  assert.deepEqual(ids([m(1), m(2), m(3)]), ['c', 'b', 'a']);
  // Nothing in common: nobody knows where they belong
  assert.deepEqual(ids([m(8), m(7)]), ['c', 'b', 'a']);
  // b is missing on Olymps while it has another one there
  assert.deepEqual(ids([m(1), m(7), m(3)]), ['c', 'b', 'a']);
  const L = olymps.addGames(G, [m(9), m(8), m(1)]);
  assert.ok(new Date(L[0].created_at) > new Date(L[1].created_at) && new Date(L[1].created_at) > new Date(L[2].created_at));
});

test('the rank is taken only when Olymps has counted more games', () => {
  const base = (win, lose, lp, h = -5) => ({
      updated_at: new Date(T + h * 36e5).toISOString(),
      games: [],
      league_stats: [{ game_type: 'SOLORANKED', win, lose, tier_info: { tier: 'DIAMOND', division: 4, lp } }],
    }),
    o = { at: T, games: [], rank: { tier: 'DIAMOND', division: 4, lp: 30, win: 49, lose: 31 } },
    of = b => {
      const r = olymps.addTo(b, o),
        x = r.league_stats[0];
      return [x.win, x.lose, x.tier_info.lp, r.updated_at === new Date(T).toISOString()];
    };
  assert.deepEqual(of(base(48, 25, 90)), [49, 31, 30, true]);
  assert.deepEqual(of(base(49, 32, 90)), [49, 32, 90, false]);
  // The same LP after seven more games is an old number: the games count, the time does not move
  assert.deepEqual(of(base(48, 25, 30)), [49, 31, 30, false]);
  assert.deepEqual(of(base(48, 25, 90, -0.1)), [48, 25, 90, false]);
  const b = base(48, 25, 90);
  assert.equal(olymps.addTo(b, null), b);
});

test('the same player is asked for once in five minutes, and only where Olymps is', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: T });
  const urls = [];
  olymps.useHttp(async u => (urls.push(u), { status: 200, text: page([]) }));
  await olymps.look('EUW', 'a b', 'x');
  t.mock.timers.tick(299e3);
  assert.equal((await olymps.look('euw', 'A B', 'X')).rank.lp, 30);
  assert.equal(await olymps.look('KR', 'a', 'x'), null);
  assert.deepEqual(urls, ['https://olymps.gg/summoner/euw/a%20b-x']);
  t.mock.timers.tick(1e3);
  olymps.useHttp(async u => (urls.push(u), Promise.reject('offline')));
  assert.equal(await olymps.look('euw', 'a b', 'x'), null);
  // A failure counts as well
  assert.equal(await olymps.look('euw', 'a b', 'x'), null);
  assert.equal(urls.length, 2);
});
