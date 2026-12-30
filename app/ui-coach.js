// Coach notes in a draft: what the numbers say about this game, in a few short sentences.
// They describe the draft and leave the decision to the player.
const joinNames = ids => ids.map(nm).join(TR ? ' ve ' : ' and ');
/** Up to two champions that change the most toward a game length, or away from it */
const mostly = (list, span, sign) =>
  list
    .map(x => ({ id: x.id, v: byLength(x.time)?.[span] ?? 0 }))
    .filter(x => x.v * sign > 1)
    .sort((a, b) => (b.v - a.v) * sign)
    .slice(0, 2);

/**
 * cur, mine, foes and options are { id, time, damage }: the selected pick, teammates, enemies and the other top picks.
 * record is your own { play, win } on the pick, if any.
 * rare is the pick rate of a rarely played pick, otherwise false.
 * versus is how the selected pick does against each enemy: { id, d }.
 */
function coachNotes({ rare, record, cur, mine, foes, options, versus }) {
  const out = [],
    note = (head, text, warn) => out.push({ head, text, warn }),
    ours = teamLength([cur, ...mine].map(x => x.time)),
    theirs = foes.length >= 2 ? teamLength(foes.map(x => x.time)) : null;
  if (rare)
    note(
      X('Rare pick', 'Nadir pick'),
      X(
        `${pc(rare, 2)} of games in this lane, mostly by people who play little else. Expect less than the number says`,
        `Bu koridordaki maçların ${pc(rare, 2)} kadarı, çoğunlukla onu ana şampiyonu yapanlar. Sayının altında kalabilirsin`,
      ),
      true,
    );
  if (record)
    note(
      X('Your record', 'Senin durumun'),
      X(
        `${pc(ownRate(record), 0)} in ${record.play} games on ${nm(cur.id)} this season`,
        `Bu sezon ${nm(cur.id)} ile ${record.play} maçta ${pc(ownRate(record), 0)}`,
      ),
    );
  if (ours && theirs) {
    const edge = ours.map((v, i) => v - theirs[i]),
      d = edge[2] - edge[0];
    if (d > 1.5) {
      const w = mostly(foes, 2, -1);
      note(
        X('Late game is yours', 'Geç oyun senin'),
        w.length
          ? X(
              `${joinNames(w.map(x => x.id))} ${w.length > 1 ? 'fade' : 'fades'} after 35 min`,
              `${joinNames(w.map(x => x.id))} 35 dakikadan sonra zayıflıyor`,
            )
          : X('Your side gets better as the game goes on', 'Maç uzadıkça senin tarafın güçleniyor'),
      );
    } else if (d < -1.5) {
      const w = mostly(foes, 2, 1);
      note(
        X('They outscale you', 'Geç oyunda onlar güçlü'),
        w.length
          ? X(
              `${joinNames(w.map(x => x.id))} ${w.length > 1 ? 'get' : 'gets'} stronger after 35 min, your edge is before 25`,
              `${joinNames(w.map(x => x.id))} 35 dakikadan sonra güçleniyor, senin avantajın 25 dakikadan önce`,
            )
          : X('Your edge is before 25 min', 'Avantajın 25 dakikadan önce'),
      );
    }
    // A pick for the part of the game where the enemy is weak
    const t = theirs[2] - theirs[0],
      span = t < -1.5 ? 2 : t > 1.5 ? 0 : -1,
      best = span >= 0 && mostly(options, span, 1)[0];
    if (best && best.id != cur.id && best.v > (byLength(cur.time)?.[span] ?? 0) + 1)
      note(
        span ? X('They are weak late', 'Geç oyunda zayıflar') : X('They are weak early', 'Erken oyunda zayıflar'),
        span
          ? X(`${nm(best.id)} fits that: ${sg(best.v)} after 35 min`, `${nm(best.id)} buna uyuyor: 35 dakikadan sonra ${sg(best.v)}`)
          : X(`${nm(best.id)} fits that: ${sg(best.v)} before 25 min`, `${nm(best.id)} buna uyuyor: 25 dakikadan önce ${sg(best.v)}`),
      );
  }
  const dmg = foes.map(x => x.damage).filter(Boolean);
  if (dmg.length >= 3) {
    const ad = dmg.reduce((a, d) => a + d.physical, 0),
      ap = dmg.reduce((a, d) => a + d.magic, 0),
      share = (Math.max(ad, ap) / dmg.reduce((a, d) => a + d.physical + d.magic + d.true, 0)) * 100;
    if (share > 62)
      note(
        ad > ap ? X('They are mostly AD', 'Hasarları çoğunlukla AD') : X('They are mostly AP', 'Hasarları çoğunlukla AP'),
        ad > ap
          ? X(`${pc(share, 0)} of their damage. Armor is worth more here`, `Hasarın ${pc(share, 0)} kadarı. Zırh bu maçta daha değerli`)
          : X(
              `${pc(share, 0)} of their damage. Magic resist is worth more here`,
              `Hasarın ${pc(share, 0)} kadarı. Büyü direnci bu maçta daha değerli`,
            ),
      );
  }
  const gaps = (needs([cur, ...mine].map(x => x.id)) || []).filter(n => !n.ok && (n.k == 'front' || n.k == 'engage'));
  if (gaps.length)
    note(
      X('Missing on your team', 'Takımında eksik'),
      gaps
        .map(n => (n.k == 'front' ? X('a frontline', 'ön hat') : X('someone to start fights', 'savaş başlatacak biri')))
        .join(X(' and ', ' ve ')),
    );
  const hard = versus.filter(x => x.d < -1.5).sort((a, b) => a.d - b.d)[0];
  if (hard)
    note(
      X('Hardest opponent', 'En zor rakip'),
      X(`${nm(hard.id)}, ${sg(hard.d)} for ${nm(cur.id)}`, `${nm(hard.id)}, ${nm(cur.id)} için ${sg(hard.d)}`),
    );
  return out.slice(0, 4 + !!rare + !!record);
}
const coachPanel = N =>
  N.length
    ? `<div class="coach" title="${X('From win rates by game length, matchups and damage. Averages, not a promise.', 'Maç süresine göre kazanma oranı, eşleşme ve hasar verisinden. Ortalamadır, garanti değil.')}">${N.map(n => `<p><b class="${n.warn ? 'warn' : ''}">${esc(n.head)}</b> ${esc(n.text)}</p>`).join('')}</div>`
    : '';
