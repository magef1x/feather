// Asks the real services whether they still answer in the format Feather expects. Runs once a day on GitHub.
import {
  useNative,
  tierlist,
  champion,
  team,
  player,
  meta,
  esports,
  wiki,
  modeBuild,
  mayhem,
  mayhemBuild,
  arenaMore,
  ladder,
  tft,
} from '../app/sources.js';

process.env.NO_SERVER = '1';
const { native } = await import('../scripts/dev.mjs');
useNative({ version: native.version(), http: (url, body) => native.http({ url, body }) });

const checks = {
  'Lolalytics tier list': async () => (await tierlist({ tier: 'emerald_plus' })).rows.length > 100,
  'Lolalytics champion': async () => {
    const c = await champion('ahri', '', { tier: 'emerald_plus' });
    return c.summary.pick.runes.set.pri.length === 4 && c.enemy.middle.length > 20 && c.items[0].length > 3;
  },
  'Lolalytics synergy': async () => {
    const { header } = await champion('ahri', '', { tier: 'emerald_plus' });
    return (await team('ahri', { lane: 'middle', tier: 'emerald_plus', patch: header.patch })).team.jungle.length > 20;
  },
  'OP.GG profile': async () => !!(await player('KR', 'Hide on bush', 'KR1', true)).game_name,
  Leaguepedia: async () => (await esports())[0].games[0].ap.length === 5,
  'LoL Wiki': async () => /Current version/.test(await wiki('Ahri/Patch history')),
  'ARAM and Arena': async () =>
    (await tierlist({}, 'aram')).rows.length > 100 &&
    (await tierlist({}, 'arena')).rows.length > 100 &&
    !!(await modeBuild('aram', 'ahri')).summary.pick &&
    (await modeBuild('arena', 'ahri')).prismatic.length > 3,
  'ARAM: Mayhem': async () => {
    const [all, one] = [await mayhem('en_US'), await mayhemBuild('ahri', 'en_US')];
    return (
      all.champs.length > 100 && all.augs.length > 100 && one.augs.length > 50 && one.items.single[1].length > 5 && one.spells.length > 1
    );
  },
  'Arena augments': async () => (await arenaMore('ahri', 'en_US')).augs.length > 20,
  Leaderboard: async () => {
    const l = await ladder('euw', 1);
    return l.players.length === 100 && l.players[0].lp > l.players[99].lp && l.cut.challenger.lp > l.cut.grandmaster.lp;
  },
  'TFT comps': async () => (await tft('en_US'))[0].units.length > 3,
  'Riot Data Dragon': async () => Object.keys((await meta('en_US')).champs).length > 150,
};

for (const [name, run] of Object.entries(checks)) {
  let result;
  try {
    result = (await run()) ? 'ok' : 'unexpected data';
  } catch (e) {
    result = e.message ?? e;
  }
  console.log(`${name}: ${result}`);
  if (result !== 'ok') process.exitCode = 1;
}
