import test from 'node:test';
import assert from 'node:assert/strict';
import * as riot from '../app/riot.js';

const T = Date.parse('2026-12-31T00:00:00Z');
const p = (i, more) => ({
  puuid: 'p' + i,
  riotIdGameName: 'P' + i,
  riotIdTagline: 'EUW',
  championId: 100 + i,
  teamId: i < 5 ? 100 : 200,
  teamPosition: 'UTILITY',
  item0: 1,
  item1: 0,
  item6: 9,
  summoner1Id: 4,
  summoner2Id: 14,
  perks: { styles: [{ selections: [{ perk: 8112 }] }, { style: 8200 }] },
  kills: i,
  deaths: 1,
  assists: 2,
  win: i < 5,
  ...more,
});
const match = (id, end, more) => ({
  metadata: { matchId: id },
  info: {
    gameDuration: 1800,
    gameEndTimestamp: end,
    gameMode: 'CLASSIC',
    queueId: 420,
    participants: Array.from({ length: 10 }, (_, i) => p(i, more)),
    teams: [
      { teamId: 100, win: true, objectives: { champion: { kills: 10 }, dragon: { kills: 2 } } },
      { teamId: 200, win: false },
    ],
  },
});

test('a match becomes a game in the list, with only the player asked for', () => {
  const g = riot.toGame(match('EUW1_1', T), 'p3');
  assert.deepEqual([g.id, g.created_at, g.game_type, g.participants.length], ['EUW1_1', new Date(T).toISOString(), 'SOLORANKED', 1]);
  assert.deepEqual([g.participants[0].champion_id, g.participants[0].items, g.participants[0].stats.result], [103, [1, 9], 'WIN']);
  assert.equal(riot.toGame(match('EUW1_1', T, { gameEndedInEarlySurrender: true }), 'p3').participants[0].stats.result, 'REMAKE');
  assert.equal(riot.toGame(match('EUW1_1', T), 'nobody'), null);
  const d = riot.toDetail(match('EUW1_1', T));
  assert.deepEqual(
    d.teams.map(t => [t.participants.length, t.game_stat.is_win, t.game_stat.dragon_kill]),
    [
      [5, true, 2],
      [5, false, 0],
    ],
  );
  assert.ok(riot.isRiotId('EUW1_7001234567') && !riot.isRiotId('ta1XN8oiMOLiaKUcvKqNQMno90oVd-aTS0oxuQb1Q5c='));
});

test('Riot only adds what OP.GG is missing, and the key only goes to Riot', async () => {
  const asked = [];
  riot.setKey(' RGAPI-x ');
  riot.useHttp(async (url, body, key) => {
    asked.push([url, key]);
    const ok = x => ({ status: 200, text: JSON.stringify(x) });
    if (url.includes('by-riot-id')) return ok({ puuid: 'p3', gameName: 'P3', tagLine: 'EUW' });
    if (url.includes('/summoner/')) return ok({ profileIconId: 7, summonerLevel: 50 });
    if (url.includes('/league/'))
      return ok([{ queueType: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', leaguePoints: 40, wins: 3, losses: 2 }]);
    if (url.includes('/ids?')) return ok(['EUW1_3', 'EUW1_2']);
    return ok(match(url.split('/').pop(), url.endsWith('_3') ? T : T - 36e5));
  });
  const old = { id: 'opgg', created_at: new Date(T - 36e5).toISOString() },
    D = await riot.addTo({ games: [old], level: 1, league_stats: [{ game_type: 'FLEXRANKED' }], lp_histories: [] }, 'euw', 'P3', 'EUW');
  // EUW1_2 is the game OP.GG already has
  assert.deepEqual(
    D.games.map(g => g.id),
    ['EUW1_3', 'opgg'],
  );
  assert.deepEqual([D.level, D.league_stats.length, D.league_stats[0].tier_info], [50, 2, { tier: 'GOLD', division: 2, lp: 40 }]);
  assert.ok(asked.every(([u, k]) => /^https:\/\/(europe|euw1)\.api\.riotgames\.com\//.test(u) && k === 'RGAPI-x'));
  assert.ok(asked.some(([u]) => u.includes(`startTime=${(T - 36e5) / 1000}`)));
  riot.useHttp(async () => ({ status: 403, text: '' }));
  await assert.rejects(riot.addTo(null, 'kr', 'New', 'KR1'), /riot key/);
  riot.setKey('');
});
