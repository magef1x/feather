// Riot's own API, for the newest games and rank of any player. Optional: it needs a key, which the user enters in Settings.
// OP.GG stays the base, with seasons, scores and trends. Riot fills in what OP.GG does not have yet.
const SERVER = {
  euw: ['euw1', 'europe'],
  eune: ['eun1', 'europe'],
  tr: ['tr1', 'europe'],
  ru: ['ru', 'europe'],
  me: ['me1', 'europe'],
  na: ['na1', 'americas'],
  br: ['br1', 'americas'],
  lan: ['la1', 'americas'],
  las: ['la2', 'americas'],
  kr: ['kr', 'asia'],
  jp: ['jp1', 'asia'],
  oce: ['oc1', 'sea'],
  sg: ['sg2', 'sea'],
  tw: ['tw2', 'sea'],
  vn: ['vn2', 'sea'],
};
const QUEUE = { 420: 'SOLORANKED', 440: 'FLEXRANKED', 450: 'ARAM', 1700: 'ARENA', 1710: 'ARENA', 2400: 'ARAM: Mayhem' };
const RANKED = { RANKED_SOLO_5x5: 'SOLORANKED', RANKED_FLEX_SR: 'FLEXRANKED' };

let key = '',
  http = null;
export const setKey = k => (key = String(k || '').trim());
export const hasKey = () => !!key;
export const useHttp = f => (http = f);

async function get(host, path) {
  const r = await http(`https://${host}.api.riotgames.com${path}`, null, key);
  if (r.status === 401 || r.status === 403) throw new Error('riot key');
  if (r.status === 429) throw new Error('riot busy');
  if (r.status === 404) throw new Error('riot missing');
  if (r.status < 200 || r.status > 299) throw new Error('riot down');
  return JSON.parse(r.text);
}
// Accounts and finished games never change, so they are asked for once
const kept = new Map();
async function once(host, path) {
  if (!kept.has(path)) {
    kept.set(
      path,
      get(host, path).catch(e => {
        kept.delete(path);
        throw e;
      }),
    );
    if (kept.size > 80) kept.delete(kept.keys().next().value);
  }
  return kept.get(path);
}
/** Accounts are known everywhere, but only three of the hosts answer for them */
const account = (region, name, tag) =>
  once(
    SERVER[region][1] === 'sea' ? 'asia' : SERVER[region][1],
    `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`,
  );

const participant = p => ({
  champion_id: p.championId,
  items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5, p.item6].filter(Boolean),
  spells: [p.summoner1Id, p.summoner2Id],
  position: p.teamPosition || '',
  team_key: String(p.teamId),
  rune: {
    primary_rune_id: p.perks?.styles?.[0]?.selections?.[0]?.perk || 0,
    secondary_page_id: p.perks?.styles?.[1]?.style || 0,
  },
  summoner: { game_name: p.riotIdGameName || p.summonerName || '?', tagline: p.riotIdTagline || '' },
  stats: {
    kill: p.kills,
    death: p.deaths,
    assist: p.assists,
    champion_level: p.champLevel,
    minion_kill: p.totalMinionsKilled,
    neutral_minion_kill: p.neutralMinionsKilled,
    gold_earned: p.goldEarned,
    total_damage_dealt_to_champions: p.totalDamageDealtToChampions,
    largest_multi_kill: p.largestMultiKill,
    result: p.gameEndedInEarlySurrender ? 'REMAKE' : p.win ? 'WIN' : 'LOSE',
  },
});
const teams = info =>
  (info.teams || []).map(t => ({
    key: String(t.teamId),
    game_stat: {
      is_win: t.win,
      champion_kill: t.objectives?.champion?.kills || 0,
      dragon_kill: t.objectives?.dragon?.kills || 0,
      baron_kill: t.objectives?.baron?.kills || 0,
      tower_kill: t.objectives?.tower?.kills || 0,
    },
  }));
/** A match in the shape of OP.GG's list, with only the player asked for */
export function toGame(m, puuid) {
  const i = m.info,
    me = i.participants.find(p => p.puuid === puuid);
  if (!me) return null;
  return {
    id: m.metadata.matchId,
    created_at: new Date(i.gameEndTimestamp || i.gameCreation + i.gameDuration * 1000).toISOString(),
    game_length_second: i.gameDuration,
    game_type: QUEUE[i.queueId] || (i.gameMode === 'CLASSIC' ? 'NORMAL' : i.gameMode),
    participants: [participant(me)],
    teams: teams(i),
  };
}
/** A match in the shape of OP.GG's detail view */
export const toDetail = m => ({
  teams: teams(m.info).map(t => ({
    ...t,
    participants: m.info.participants.filter(p => String(p.teamId) === t.key).map(participant),
  })),
});
export const isRiotId = id => /^[A-Z0-9]{2,5}_\d+$/.test(id);
export const detail = async (region, id) => toDetail(await once(SERVER[region][1], '/lol/match/v5/matches/' + id));

const rankOf = e => ({
  game_type: RANKED[e.queueType],
  win: e.wins,
  lose: e.losses,
  is_hot_streak: e.hotStreak,
  tier_info: { tier: e.tier, division: { I: 1, II: 2, III: 3, IV: 4 }[e.rank] || 1, lp: e.leaguePoints },
});
/** Adds rank, level and the games OP.GG does not have yet. base may be null when OP.GG does not know the player */
export async function addTo(base, region, name, tag) {
  const [platform, wide] = SERVER[region],
    acc = await account(region, name, tag),
    newest = Math.max(0, ...(base?.games || []).map(g => +new Date(g.created_at))),
    // Only what is missing is asked for: a key allows 100 requests in two minutes
    query = newest ? `startTime=${Math.floor(newest / 1000)}&count=20` : 'count=10',
    [who, league, ids] = await Promise.all([
      get(platform, '/lol/summoner/v4/summoners/by-puuid/' + acc.puuid),
      get(platform, '/lol/league/v4/entries/by-puuid/' + acc.puuid),
      get(wide, `/lol/match/v5/matches/by-puuid/${acc.puuid}/ids?${query}`),
    ]),
    found = await Promise.all(ids.map(id => once(wide, '/lol/match/v5/matches/' + id).catch(() => null))),
    games = found
      .map(m => m && toGame(m, acc.puuid))
      // A game that OP.GG has as well must not show twice
      .filter(g => g && +new Date(g.created_at) > newest + 6e4)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    ranks = league.filter(e => RANKED[e.queueType]).map(rankOf),
    solo = ranks.find(r => r.game_type === 'SOLORANKED'),
    now = new Date().toISOString();
  return {
    ...(base || { gamesFailed: false }),
    game_name: acc.gameName || base?.game_name || name,
    tagline: acc.tagLine || base?.tagline || tag,
    level: who.summonerLevel,
    profile_image_url: who.profileIconId + '.png',
    updated_at: now,
    league_stats: [...ranks, ...(base?.league_stats || []).filter(x => !ranks.some(r => r.game_type === x.game_type))],
    lp_histories: [...(base?.lp_histories || []), ...(solo ? [{ created_at: now, tier_info: solo.tier_info }] : [])],
    games: [...games, ...(base?.games || [])],
    riot: 'ok',
  };
}
/** Whether Riot accepts the key */
export const test = () => get('europe', '/riot/account/v1/accounts/by-riot-id/Kaori/EUW33').then(() => true);
