// Asks the real services whether they still answer in the format Feather expects. Runs once a day on GitHub.
import { tierlist, champion, team, player, meta } from '../sources.mjs';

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
  'Riot Data Dragon': async () => Object.keys((await meta('en_US')).champs).length > 150,
};

for (const [name, run] of Object.entries(checks)) {
  let result;
  try {
    result = (await run()) ? 'ok' : 'unexpected data';
  } catch (e) {
    result = e.message;
  }
  console.log(`${name}: ${result}`);
  if (result !== 'ok') process.exitCode = 1;
}
