import test from 'node:test';
import assert from 'node:assert/strict';
import { lastSkins, decode, parseReply, pageLists, parseLadder, addHistory, pro, playedGame, parseLobby } from '../app/sources.js';

test('decode follows base-36 references, shared objects and cycles', () => {
  const objs = [{ row: '1', cid: '2', self: '0' }, { wr: '3', tags: '4' }, 103, 52.9, ['5', '5'], 'S+'];
  const [a] = decode(`<html><script type="qwik/json">${JSON.stringify({ objs })}</script></html>`);
  assert.equal(a.cid, 103);
  assert.deepEqual(a.row, { wr: 52.9, tags: ['S+', 'S+'] });
  assert.equal(a.self, a);
});

test('decode explains a page without data', () => {
  assert.throws(() => decode('<html></html>'), /No data found/);
});

test('parseReply reads nested classes, lists, strings and nulls', () => {
  const text =
    'class R: data\nclass D: name,tier,list\nclass T: tier,lp\n\nR(D("a \\"b\\" (c), [d]",T("GOLD",-4),[T(null,1.5),T("IRON",true)]))';
  assert.deepEqual(parseReply(text), {
    data: {
      name: 'a "b" (c), [d]',
      tier: { tier: 'GOLD', lp: -4 },
      list: [
        { tier: null, lp: 1.5 },
        { tier: 'IRON', lp: true },
      ],
    },
  });
});

test('parseReply rejects a cut-off reply', () => {
  assert.throws(() => parseReply('class R: data\n\nR([1,2'), /unexpected reply/);
});

test('pageLists reads the lists inside an OP.GG page', () => {
  const push = t => `<script>self.__next_f.push([1,${JSON.stringify(t)}])</script>`;
  const html = push('1:{"data":[{"id":1,"t":"a ] \\" }"},{"id":2}],"da') + push('ta":[[3]],"x":1}');
  assert.deepEqual(pageLists(html, 'data'), [[{ id: 1, t: 'a ] " }' }, { id: 2 }], [[3]]]);
});

test('parseLadder reads one player', () => {
  const td = t => `<td class="x">${t}</td>`;
  const row = `<tr id="a">${td('1')}${td('<a href="/lol/summoners/euw/Two%20Words-T%C3%BCr"><img src="x/profileIcon77.jpg?v=1"/></a>')}${td('<div class="b">Challenger</div>')}${td('<div>1,234</div>')}${td('<a data-tooltip-content="Kai&#x27;Sa"></a>')}${td('99')}${td('<span>60<!-- -->W</span><span>40<!-- -->L</span>')}</tr>`;
  assert.deepEqual(parseLadder(row), [
    { rank: 1, name: 'Two Words', tag: 'Tür', icon: 77, pro: false, tier: 'CHALLENGER', lp: 1234, champs: ["Kai'Sa"], win: 60, lose: 40 },
  ]);
});

test('addHistory uses a rank that is newer than the profile', () => {
  const s = {
    updated_at: '2026-01-01',
    league_stats: [{ game_type: 'SOLORANKED', win: 5, tier_info: { tier: 'EMERALD', division: 2, lp: 11 } }],
  };
  addHistory(s, [
    { created_at: '2026-01-02', tier_info: { tier: 'DIAMOND', division: 4, lp: 30 } },
    { created_at: '2025-12-30', tier_info: { tier: 'GOLD', division: 2, lp: 1 } },
  ]);
  assert.equal(s.league_stats[0].tier_info.tier, 'DIAMOND');
  assert.equal(s.updated_at, '2026-01-02');
});

test('lastSkins skips colour variants and the classic look', () => {
  const skins = [0, 1, 2, 9, 46].map(num => ({ num })).concat({ num: 52, parentSkin: 46 });
  assert.deepEqual(lastSkins({ skins }), [46, 9, 2]);
  assert.deepEqual(lastSkins({ skins: [{ num: 0 }] }), []);
  assert.deepEqual(lastSkins(null), []);
});
test('pro names a player, with or without a team', () => {
  const t = { position: 'ADC', pro_team: { acronym: 'KC', name: 'Karmine Corp', image_url: 'a', image_url_dark_mode: 'b' } };
  assert.deepEqual(pro({ nickname: 'Kaori', current_pro_team: t }), {
    nick: 'Kaori',
    pos: 'ADC',
    team: 'KC',
    full: 'Karmine Corp',
    logo: 'b',
  });
  assert.equal(pro({ nickname: 'X', current_pro_team: { pro_team: { acronym: null, name: 'Progamer', image_url: 'c' } } }).logo, '');
  assert.equal(pro(null), null);
});

test('playedGame notes your own game, and nothing from practice or bots', () => {
  const one = (n, team, k, more) => ({
    riotIdGameName: n,
    riotIdTagLine: 'EUW',
    rawChampionName: 'game_character_displayname_Ahri',
    team,
    scores: { kills: k, deaths: 2, assists: 3, creepScore: 180 },
    items: [
      { slot: 1, itemID: 3020 },
      { slot: 0, itemID: 3118 },
    ],
    ...more,
  });
  const data = {
    activePlayer: { riotIdGameName: 'Me', riotIdTagLine: 'EUW' },
    allPlayers: [
      one('Me', 'ORDER', 7, {
        summonerSpells: {
          summonerSpellOne: { rawDisplayName: 'GeneratedTip_SummonerSpell_SummonerFlash_DisplayName' },
          summonerSpellTwo: { rawDisplayName: 'GeneratedTip_SummonerSpell_SummonerDot_DisplayName' },
        },
        runes: { keystone: { id: 8112 }, secondaryRuneTree: { id: 8200 } },
      }),
      one('Friend', 'ORDER', 5),
      one('Foe', 'CHAOS', 9),
    ],
    events: { Events: [{ EventName: 'GameStart' }, { EventName: 'GameEnd', Result: 'Win' }] },
    gameData: { gameMode: 'CLASSIC', gameTime: 1800.4 },
  };
  const g = playedGame(JSON.stringify(data), 1e12);
  assert.deepEqual(
    [g.name, g.champ, g.result, g.k, g.d, g.a, g.cs, g.team, g.time, g.end - g.start],
    ['Me', 'Ahri', 'WIN', 7, 2, 3, 180, 12, 1800, 1800400],
  );
  assert.deepEqual(
    [g.items, g.spells, g.runes],
    [
      [3118, 3020],
      ['SummonerFlash', 'SummonerDot'],
      [8112, 8200],
    ],
  );
  assert.ok(!JSON.stringify(g).includes('Foe') && !JSON.stringify(g).includes('Friend'));
  assert.equal(playedGame(JSON.stringify({ ...data, events: {} }), 1).result, '');
  assert.equal(playedGame(JSON.stringify({ ...data, gameData: { gameMode: 'PRACTICETOOL', gameTime: 900 } }), 1), null);
  assert.equal(playedGame(JSON.stringify({ ...data, allPlayers: [...data.allPlayers, one('Bot', 'CHAOS', 0, { isBot: true })] }), 1), null);
  assert.equal(playedGame('not json', 1), null);
});

test('parseLobby keeps champions, lanes and bans, and nothing about people', () => {
  const p = (cellId, championId, assignedPosition) => ({
      cellId,
      championId,
      assignedPosition,
      summonerId: 99,
      gameName: 'Secret',
      puuid: 'x',
    }),
    pick = (actorCellId, championId, completed) => ({ type: 'pick', actorCellId, championId, completed }),
    ban = (championId, completed = true) => ({ type: 'ban', actorCellId: 0, championId, completed }),
    data = {
      gameId: 7,
      localPlayerCellId: 2,
      myTeam: [p(0, 119, 'bottom'), p(1, 910, 'middle'), p(2, 876, 'jungle'), p(3, 40, 'utility'), p(4, 0, 'top')],
      theirTeam: [p(5, 53, ''), p(6, 161, ''), p(7, 0, '')],
      actions: [
        [ban(24), ban(0), ban(157, false), ban(24)],
        [pick(0, 119, true), pick(5, 53, true)],
        [pick(6, 161, true), pick(1, 910, true), pick(2, 876, true), pick(3, 40, false)],
      ],
    };
  const d = parseLobby(JSON.stringify(data));
  assert.deepEqual(d, {
    id: '7',
    lane: 'jungle',
    mine: 876,
    allies: [
      { id: 119, lane: 'bottom' },
      { id: 910, lane: 'middle' },
    ],
    enemies: [53, 161],
    bans: [24],
  });
  assert.ok(!JSON.stringify(d).includes('Secret'));
  assert.equal(parseLobby(JSON.stringify({ ...data, benchEnabled: true })), null);
  assert.equal(parseLobby(JSON.stringify({ ...data, isSpectating: true })), null);
  assert.equal(parseLobby(null), null);
});
