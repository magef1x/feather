// Training: three short games for the time between two matches. Nothing here touches League.
// Everything is measured in League's own units, with the speeds, ranges, widths and attack times of the live game
// (League of Legends Wiki, December 2026), so the timing carries over.
const TR_W = 1900, // units across, close to what a full screen shows around a champion
  TR_H = 1180,
  TILT = 0.78, // the camera looks down at an angle, so distances up the screen look shorter
  BODY = 65; // radius of a champion
// cast time, speed, width, range
const SHOTS = [
  ['Ezreal', 0.25, 2000, 120, 1200, '#ffe08a'],
  ['Morgana', 0.25, 1200, 140, 1300, '#b98cff'],
  ['Blitzcrank', 0.25, 1800, 140, 1115, '#ffc14d'],
  ['Lux', 0.25, 1200, 140, 1300, '#fff3b0'],
  ['Thresh', 0.5, 1900, 140, 1100, '#7dffb2'],
  ['Nidalee', 0.25, 1300, 80, 1500, '#ffb36b'],
  ['Ahri', 0.25, 1550, 120, 1000, '#ff8fc7'],
  ['LeeSin', 0.25, 1800, 120, 1200, '#8fd0ff'],
  ['Amumu', 0.25, 2000, 160, 1100, '#c6e07a'],
  ['Elise', 0.25, 1600, 110, 1100, '#f0f0f5'],
];
// range, move speed, share of an attack that is wind-up, speed of the shot
const SHOOTERS = {
  Vayne: [550, 330, 0.1754, 2000],
  Ashe: [600, 325, 0.2193, 2500],
  Caitlyn: [650, 325, 0.1771, 2500],
  Jinx: [525, 325, 0.1688, 2750],
  Kaisa: [525, 335, 0.1611, 2000],
  Kindred: [500, 325, 0.1754, 2000],
};
// health when it first spawns, damage of Smite by then
const PRIZES = [
  [() => X('Drake', 'Ejder'), 3625, 1000, 125, '#ff9d6b'],
  [() => X('Rift Herald', 'Alamet'), 7000, 1000, 110, '#b18cff'],
  [() => X('Elder Dragon', 'Kadim Ejder'), 11500, 1400, 125, '#8fd0ff'],
  [() => X('Baron Nashor', 'Baron Nashor'), 16300, 1400, 105, '#c58cff'],
];
const GAMES = () => ({
  dodge: [
    X('Dodge', 'Kaçış'),
    X(
      'Right click to move. Three hits end the round, and you have one Flash',
      'Sağ tıkla yürü. Üç isabet turu bitirir, bir Flash hakkın var',
    ),
    X('seconds', 'saniye'),
  ],
  kite: [
    X('Kite', 'Kite'),
    X(
      'Right click the enemy or press A and click to attack, and walk between attacks. 45 seconds, five hits end the round',
      'Rakibe sağ tıkla ya da A’ya basıp tıkla, vuruşlar arasında yürü. 45 saniye, beş vuruş yersen biter',
    ),
    '%',
  ],
  smite: [
    'Smite',
    X(
      'Keep the cursor on the monster and Smite when its health is under your damage, before the enemy jungler does. Ten monsters',
      'İmleci canavarda tut, canı Smite hasarının altına inince rakip ormancıdan önce bas. On canavar',
    ),
    '/10',
  ],
});
const trainSet = () => (S.train = { game: 'dodge', ping: 30, flash: 'd', champ: 'Vayne', as: 1.2, log: {}, ...S.train });
const pics = new Map();
const pic = i => {
  if (!pics.has(i)) {
    const p = new Image();
    p.src = `${dd()}champion/${i}.png`;
    pics.set(i, p);
  }
  return pics.get(i);
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  within = (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  between = (a, b) => a + Math.random() * (b - a);

let tg = null; // the round on screen

/** Walks towards a point at a steady speed, as champions do: no run-up and no slowing down. Returns whether it arrived */
function walk(u, to, dt, stop = 0) {
  const d = dist(u, to),
    go = Math.min(u.ms * dt, d - stop);
  if (go <= 0) return true;
  u.x += ((to.x - u.x) / d) * go;
  u.y += ((to.y - u.y) / d) * go;
  if (!u.free) {
    u.x = within(u.x, BODY, TR_W - BODY);
    u.y = within(u.y, BODY + 60, TR_H - BODY);
  }
  return d - stop - go < 0.01;
}

const PLAY = {
  dodge: {
    start(g) {
      const mine = S.pool.map(id => M.champs[id]?.i).find(Boolean) || 'Ezreal';
      Object.assign(g, {
        me: { i: mine, x: TR_W / 2, y: TR_H / 2, ms: 375 },
        lives: 3,
        shots: [],
        next: 0.8,
        dodged: 0,
        safe: 0,
        flash: 1,
      });
    },
    step(g, dt) {
      const m = g.me;
      if (m.to && walk(m, m.to, dt)) m.to = null;
      g.safe -= dt;
      if ((g.next -= dt) <= 0) {
        // From one shot every 1.5 seconds to two a second and more
        g.next = within(1.5 - g.t * 0.016, 0.4, 1.5) * between(0.75, 1.25);
        const s = SHOTS[Math.floor(Math.random() * SHOTS.length)],
          far = between(650, s[4] * 0.92);
        let a, from;
        for (let k = 0; k < 20; k++) {
          a = Math.random() * 6.283;
          from = { x: m.x + Math.cos(a) * far, y: m.y + Math.sin(a) * far };
          if (from.x > 40 && from.x < TR_W - 40 && from.y > 110 && from.y < TR_H - 40) break;
        }
        from.x = within(from.x, 40, TR_W - 40);
        from.y = within(from.y, 110, TR_H - 40);
        // Half of them aim where you stand, the others where you are walking to
        const wait = s[1] + dist(from, m) / s[2],
          lead = m.to && Math.random() < 0.5 ? Math.min(wait * m.ms, dist(m, m.to)) / (dist(m, m.to) || 1) : 0,
          at = lead ? { x: m.x + (m.to.x - m.x) * lead, y: m.y + (m.to.y - m.y) * lead } : { x: m.x, y: m.y },
          d = dist(from, at) || 1;
        g.shots.push({
          s,
          x0: from.x,
          y0: from.y,
          x: from.x,
          y: from.y,
          dx: (at.x - from.x) / d,
          dy: (at.y - from.y) / d,
          cast: s[1],
          gone: 0,
        });
      }
      for (const p of g.shots) {
        if (p.cast > 0) {
          p.cast -= dt;
          continue;
        }
        p.gone += p.s[2] * dt;
        p.x = p.x0 + p.dx * p.gone;
        p.y = p.y0 + p.dy * p.gone;
        if (g.safe <= 0 && dist(p, m) < p.s[3] / 2 + BODY) {
          p.hit = true;
          g.lives--;
          g.safe = 1;
          g.flashRed = 0.25;
        } else if (p.gone > p.s[4]) {
          p.done = true;
          g.dodged++;
        }
      }
      g.shots = g.shots.filter(p => !p.hit && !p.done);
      if (!g.lives) finish(g, Math.round(g.t * 10) / 10, X(`${g.dodged} dodged`, `${g.dodged} skillshot’tan kaçtın`));
    },
    order(g, to) {
      g.me.to = to;
    },
    key(g, k) {
      if (k == 's') g.me.to = null;
      if (k == S.train.flash && g.flash) {
        g.flash = 0;
        const m = g.me,
          c = g.mouse,
          d = dist(m, c) || 1,
          go = Math.min(400, d);
        g.marks.push({ x: m.x, y: m.y, t: 0.3, c: '#ffe08a' });
        m.x = within(m.x + ((c.x - m.x) / d) * go, BODY, TR_W - BODY);
        m.y = within(m.y + ((c.y - m.y) / d) * go, BODY + 60, TR_H - BODY);
        m.to = null;
      }
    },
    draw(g, D) {
      for (const p of g.shots) {
        if (p.gone < 260) D.unit({ i: p.s[0], x: p.x0, y: p.y0 }, 'foe', null, p.cast > 0 ? 1 : 1 - p.gone / 260);
        if (p.cast <= 0) D.shot(p);
      }
      D.unit(g.me, g.safe > 0 ? 'hurt' : 'me', g.lives / 3, 1, 3);
    },
    info: g => [
      [g.t.toFixed(1), X('seconds', 'saniye')],
      [g.dodged, X('dodged', 'kaçış')],
      [g.flash ? S.train.flash.toUpperCase() : '–', 'Flash'],
    ],
  },

  kite: {
    start(g) {
      const c = SHOOTERS[S.train.champ];
      Object.assign(g, {
        me: { i: S.train.champ, x: 900, y: 620, ms: c[1] + 45, free: true, range: c[0], wind: c[2] / S.train.as, fly: c[3] },
        foe: { i: 'Darius', x: 1500, y: 620, ms: 240, free: true, cd: 0.6 },
        // The camera is locked on you, as in the game, so there is no wall to run into
        follow: true,
        lives: 5,
        ready: 0,
        hits: 0,
        cancelled: 0,
        balls: [],
        every: 1 / S.train.as,
      });
    },
    step(g, dt) {
      const m = g.me,
        e = g.foe,
        reach = m.range + 2 * BODY;
      g.ready -= dt;
      if (g.wind > 0) {
        if ((g.wind -= dt) <= 0) {
          g.wind = 0;
          g.balls.push({ x: m.x, y: m.y });
          g.fired = (g.fired || 0) + 1;
        }
      } else if (g.target) {
        // Out of range you walk up first, and an attack that is not ready yet makes you stand still, as in the game
        if (dist(m, e) > reach) walk(m, e, dt, reach - 1);
        else if (g.ready <= 0) {
          g.wind = m.wind;
          g.ready = g.every;
          // A late attack is time lost
        }
      } else if (m.to && walk(m, m.to, dt)) m.to = null;
      for (const b of g.balls) {
        const d = dist(b, e),
          go = m.fly * dt;
        if (d <= go + 20) {
          b.done = true;
          g.hits++;
          e.hurt = 0.1;
        } else {
          b.x += ((e.x - b.x) / d) * go;
          b.y += ((e.y - b.y) / d) * go;
        }
      }
      g.balls = g.balls.filter(b => !b.done);
      e.hurt -= dt;
      // Running away for good does not help: it catches up when it is far behind
      e.ms = (240 + g.t * 1.3) * (dist(m, e) > 950 ? 1.7 : 1);
      e.cd -= dt;
      if (e.swing > 0) {
        if ((e.swing -= dt) <= 0 && dist(m, e) < 125 + 2 * BODY + 60) {
          g.lives--;
          g.flashRed = 0.25;
        }
      } else if (dist(m, e) > 125 + 2 * BODY) walk(e, m, dt, 125 + 2 * BODY - 1);
      else if (e.cd <= 0) {
        e.swing = 0.3;
        e.cd = 1.4;
      }
      if (g.t >= 45 || !g.lives) {
        // Getting caught early counts against the whole round, so standing still does not pay
        const best = Math.floor(45 / g.every),
          part = Math.min(100, Math.round((g.hits / best) * 100));
        finish(
          g,
          part,
          X(
            `${g.hits} of ${best} possible attacks, ${g.cancelled} cancelled, hit ${5 - g.lives} times`,
            `${best} vuruşun ${g.hits} tanesi, ${g.cancelled} iptal, ${5 - g.lives} kez vuruldun`,
          ),
          g.lives ? '' : X('Caught', 'Yakalandın'),
        );
      }
    },
    stop(g) {
      // Moving during the wind-up throws the attack away, and it is ready again at once
      if (g.wind > 0) {
        g.wind = 0;
        g.ready = 0;
        g.cancelled++;
        g.marks.push({ x: g.me.x, y: g.me.y - 210, t: 0.6, say: X('cancelled', 'iptal') });
      }
    },
    order(g, to, left) {
      const on = dist(to, g.foe) < 120;
      if (left) {
        // A and click: attack what is near, walk there when nothing is in reach
        if (on || dist(g.me, g.foe) <= g.me.range + 2 * BODY) g.target = true;
        else {
          this.stop(g);
          g.target = false;
          g.me.to = to;
        }
        return;
      }
      if (on) {
        g.target = true;
        return;
      }
      this.stop(g);
      g.target = false;
      g.me.to = to;
    },
    key(g, k) {
      if (k == 's') {
        this.stop(g);
        g.target = false;
        g.me.to = null;
      }
    },
    draw(g, D) {
      if (g.aim) D.ring(g.me, g.me.range + BODY, '#7fb6ff66');
      if (g.foe.swing > 0) D.ring(g.foe, 125 + BODY + 40, '#ff8f8699');
      const L = [
        [g.foe, () => D.unit(g.foe, 'foe', Math.max(0.04, 1 - g.t / 45), g.foe.hurt > 0 ? 0.6 : 1)],
        [g.me, () => D.unit(g.me, 'me', g.lives / 5, 1, 5, g.wind > 0 ? 1 - g.wind / g.me.wind : 0)],
      ];
      L.sort((a, b) => a[0].y - b[0].y).forEach(x => x[1]());
      for (const b of g.balls) D.ball(b);
    },
    info: g => [
      [Math.max(0, 45 - g.t).toFixed(0), X('seconds left', 'saniye kaldı')],
      [
        Math.min(100, Math.round((g.hits / Math.max(1, Math.floor(Math.max(0, g.t - 0.6) / g.every))) * 100)) + '%',
        X('of all attacks', 'olası vuruş'),
      ],
      [g.cancelled, X('cancelled', 'iptal')],
    ],
  },

  smite: {
    start(g) {
      Object.assign(g, {
        me: { i: S.pool.map(id => M.champs[id]?.i).find(Boolean) || 'LeeSin', x: 640, y: 700, ms: 0 },
        n: 0,
        won: 0,
        times: [],
      });
      this.next(g);
    },
    next(g) {
      const p = PRIZES[g.n < 3 ? 0 : g.n < 5 ? 1 : g.n < 7 ? 2 : 3];
      Object.assign(g, {
        prize: p,
        hp: Math.min(p[1], p[2] + between(1800, 3800)),
        spot: { x: 960, y: 560 },
        tick: 0.8,
        open: 0,
        over: 0,
        // The enemy jungler gets quicker with every monster
        rival: within(0.42 - g.n * 0.026, 0.16, 0.42) * between(0.8, 1.25),
      });
      g.verdict = null;
    },
    step(g, dt) {
      const dmg = g.prize[2];
      if (g.over > 0) {
        if ((g.over -= dt) <= 0) {
          g.n++;
          if (g.n >= 10) {
            const T = g.times,
              ms = T.length ? Math.round((T.reduce((a, b) => a + b, 0) / T.length) * 1000) : 0;
            finish(g, g.won, ms ? X(`${ms} ms on average to react`, `ortalama ${ms} ms tepki`) : '');
          } else this.next(g);
        }
        return;
      }
      if ((g.tick -= dt) <= 0) {
        // Attacks all the time, and now and then a spell that takes a big piece at once
        const big = Math.random() < 0.13;
        g.hp -= big ? between(280, 620) * (dmg / 1000) : between(35, 120) * (dmg / 1000);
        g.tick = between(0.05, 0.16);
        g.bump = big ? 0.12 : 0.04;
      }
      g.bump -= dt;
      if (g.hp <= dmg) {
        g.open += dt;
        if (g.hp <= 0) this.done(g, false, X('Killed before anyone smited', 'Kimse Smite atamadan öldü'));
        else if (g.open >= g.rival)
          this.done(g, false, X(`Stolen after ${Math.round(g.open * 1000)} ms`, `${Math.round(g.open * 1000)} ms sonra çalındı`));
      }
    },
    done(g, won, text) {
      g.over = 1.3;
      g.verdict = [won, text];
      if (won) g.won++;
      else g.flashRed = 0.2;
      g.hp = Math.max(0, g.hp);
    },
    order() {},
    key(g, k) {
      if (k != (S.train.flash == 'd' ? 'f' : 'd') || g.over > 0) return;
      // Smite finds an epic monster within 125 units of the cursor
      if (dist(g.mouse, g.spot) > g.prize[3] + 125) {
        g.marks.push({ x: g.mouse.x, y: g.mouse.y, t: 0.7, say: X('no target', 'hedef yok') });
        return;
      }
      const left = g.hp - g.prize[2];
      g.beam = 0.25;
      if (left <= 0) {
        g.times.push(g.open);
        g.hp = 0;
        this.done(g, true, X(`Secured in ${Math.round(g.open * 1000)} ms`, `${Math.round(g.open * 1000)} ms’de aldın`));
      } else {
        g.hp = left;
        this.done(g, false, X(`Too early, ${kn(Math.ceil(left))} health left`, `Erken, ${kn(Math.ceil(left))} can kaldı`));
      }
    },
    draw(g, D) {
      D.monster(g);
      D.unit(g.me, 'me', 1);
    },
    info: g => [
      [g.won, X('secured', 'aldın')],
      [`${Math.min(10, g.n + 1)}/10`, X('monster', 'canavar')],
      [kn(g.prize[2]), X('Smite damage', 'Smite hasarı')],
    ],
  },
};

function finish(g, score, text, title = '') {
  g.on = false;
  const L = (S.train.log[g.name] ||= []),
    best = Math.max(0, ...L.map(x => x.s));
  L.push({ s: score, t: Date.now() });
  S.train.log[g.name] = L.slice(-30);
  save();
  const unit = GAMES()[g.name][2];
  cover(
    `${title || (score > best && L.length > 1 ? X('New best', 'Yeni rekor') : X('Round over', 'Tur bitti'))}`,
    `<b class="big">${trainNum(score, unit)}</b><p>${esc(text)}</p>`,
    X('Again', 'Tekrar'),
  );
  trainStats();
}
const trainNum = (n, unit) => `${n.toLocaleString(TR ? 'tr' : 'en')}${/^[%/]/.test(unit) ? unit : ' ' + unit}`;
function cover(title, text, button) {
  const c = $('#tcover');
  if (!c) return;
  c.innerHTML = `<h2>${title}</h2>${text}<button class="btn main" data-tgo>${button}<small>${X('Space', 'Boşluk')}</small></button>`;
  c.hidden = false;
}
function trainStats() {
  const box = $('#tstat');
  if (!box) return;
  const unit = GAMES()[S.train.game][2],
    L = (S.train.log[S.train.game] || []).map(x => x.s),
    last = L.slice(-10),
    mean = last.reduce((a, b) => a + b, 0) / (last.length || 1);
  box.innerHTML = L.length
    ? `<div><b>${trainNum(Math.max(...L), unit)}</b><span class="m">${X('best', 'rekor')}</span></div><div><b>${trainNum(Math.round(mean * 10) / 10, unit)}</b><span class="m">${X(`average of the last ${last.length}`, `son ${last.length} tur ortalaması`)}</span></div>${L.length > 2 ? `<div class="tsp">${spark(L, L.at(-1) >= L[0])}</div>` : ''}`
    : '';
}

/** The ground is made up here: dark grass, a worn path and scattered stones. Painted once and reused */
let ground = null;
function paintGround(w, h) {
  if (ground?.width == w && ground.height == h) return ground;
  const c = (ground = document.createElement('canvas')),
    x = c.getContext('2d');
  c.width = w;
  c.height = h;
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    blob = (n, size, col) => {
      for (let i = 0; i < n; i++) {
        const px = r() * w,
          py = r() * h,
          s = size * (0.4 + r());
        const g = x.createRadialGradient(px, py, 0, px, py, s);
        g.addColorStop(0, col);
        g.addColorStop(1, 'transparent');
        x.fillStyle = g;
        x.fillRect(px - s, py - s, s * 2, s * 2);
      }
    };
  x.fillStyle = '#1d2a25';
  x.fillRect(0, 0, w, h);
  blob(60, w * 0.12, '#2b3d3044');
  blob(40, w * 0.1, '#13201d66');
  x.strokeStyle = '#3a372c';
  x.lineCap = 'round';
  x.filter = `blur(${Math.round(w / 40)}px)`;
  for (const [lw, a] of [
    [0.2, 0.25],
    [0.15, 0.35],
    [0.1, 0.4],
  ]) {
    x.globalAlpha = a;
    x.lineWidth = w * lw * 0.8;
    x.beginPath();
    x.moveTo(-50, h * 0.9);
    x.bezierCurveTo(w * 0.3, h * 0.75, w * 0.6, h * 0.45, w + 50, h * 0.2);
    x.stroke();
  }
  x.filter = 'none';
  for (let i = 0; i < 260; i++) {
    const px = r() * w,
      py = r() * h,
      s = (1 + r() * 5) * (w / 1240);
    x.globalAlpha = 0.18 + r() * 0.25;
    x.fillStyle = r() < 0.5 ? '#4b5a4d' : '#0f1815';
    x.beginPath();
    x.ellipse(px, py, s * 1.4, s * 0.8, r() * 3, 0, 7);
    x.fill();
  }
  x.globalAlpha = 1;
  return c;
}

/** Darker towards the edges */
const shade = (w, h, x) => {
  const v = x.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
  v.addColorStop(0, 'transparent');
  v.addColorStop(1, '#0b0f0ecc');
  return v;
};

function trainLoop(g) {
  const cv = g.cv,
    x = cv.getContext('2d');
  let last = performance.now();
  const D = {
    at: (px, py) => [(px - g.cam.x) * g.k, (py - g.cam.y) * g.k * TILT],
    ring(u, r, col, w = 2) {
      const [a, b] = this.at(u.x, u.y);
      x.strokeStyle = col;
      x.lineWidth = w * g.dpr;
      x.beginPath();
      x.ellipse(a, b, r * g.k, r * g.k * TILT, 0, 0, 7);
      x.stroke();
    },
    /** A champion: its real size as a ring on the ground, its portrait above and a health bar */
    unit(u, side, hp, alpha = 1, parts = 0, wind = 0) {
      const [a, b] = this.at(u.x, u.y),
        s = 30 * (g.k / 0.65),
        col = side == 'foe' ? '#ff8f86' : side == 'hurt' ? '#ffd36b' : '#7fe3bd',
        cy = b - s * 0.95;
      x.globalAlpha = alpha * (side == 'hurt' && Math.floor(g.t * 14) % 2 ? 0.45 : 1);
      x.fillStyle = '#0007';
      x.beginPath();
      x.ellipse(a, b, BODY * g.k, BODY * g.k * TILT, 0, 0, 7);
      x.fill();
      this.ring(u, BODY, col, 2);
      const p = pic(u.i);
      x.save();
      x.beginPath();
      x.arc(a, cy, s, 0, 7);
      x.fillStyle = '#25242d';
      x.fill();
      x.clip();
      if (p.complete && p.naturalWidth) x.drawImage(p, a - s * 1.12, cy - s * 1.12, s * 2.24, s * 2.24);
      x.restore();
      x.strokeStyle = col;
      x.lineWidth = 2.5 * g.dpr;
      x.beginPath();
      x.arc(a, cy, s, 0, 7);
      x.stroke();
      if (wind) {
        x.strokeStyle = '#fff';
        x.lineWidth = 4 * g.dpr;
        x.beginPath();
        x.arc(a, cy, s + 4 * g.dpr, -1.57, -1.57 + 6.283 * wind);
        x.stroke();
      }
      if (hp != null) this.bar(a, cy - s - 16 * g.dpr, 78 * (g.k / 0.65), 9 * g.dpr, hp, col, parts);
      x.globalAlpha = 1;
    },
    bar(cx, y, w, h, part, col, parts = 0) {
      x.fillStyle = '#0b0b10';
      x.fillRect(cx - w / 2 - g.dpr, y - g.dpr, w + 2 * g.dpr, h + 2 * g.dpr);
      x.fillStyle = col;
      x.fillRect(cx - w / 2, y, w * within(part, 0, 1), h);
      x.fillStyle = '#0b0b10';
      for (let i = 1; i < parts; i++) x.fillRect(cx - w / 2 + (w * i) / parts - g.dpr / 2, y, g.dpr, h);
    },
    shot(p) {
      const [a, b] = this.at(p.x, p.y),
        r = (p.s[3] / 2) * g.k,
        ang = Math.atan2(p.dy * TILT, p.dx),
        tail = Math.min(p.gone, 260) * g.k;
      x.save();
      x.translate(a, b);
      x.rotate(ang);
      const l = x.createLinearGradient(-tail, 0, 0, 0);
      l.addColorStop(0, 'transparent');
      l.addColorStop(1, p.s[5] + '99');
      x.fillStyle = l;
      x.beginPath();
      x.moveTo(-tail, 0);
      x.lineTo(0, -r);
      x.lineTo(0, r);
      x.fill();
      x.fillStyle = p.s[5];
      x.shadowColor = p.s[5];
      x.shadowBlur = 16 * g.dpr;
      x.beginPath();
      x.ellipse(0, 0, r, r * 0.86, 0, 0, 7);
      x.fill();
      x.shadowBlur = 0;
      x.fillStyle = '#fffc';
      x.beginPath();
      x.ellipse(r * 0.15, 0, r * 0.45, r * 0.38, 0, 0, 7);
      x.fill();
      x.restore();
    },
    ball(b) {
      const [a, c] = this.at(b.x, b.y);
      x.fillStyle = '#dff3ff';
      x.beginPath();
      x.arc(a, c - 22 * g.dpr, 5 * g.dpr, 0, 7);
      x.fill();
    },
    /** A big monster of our own: a dark shape with horns and glowing eyes, not one of the game's models */
    monster(g) {
      const [name, full, dmg, r, col] = g.prize,
        [a, b] = this.at(g.spot.x, g.spot.y),
        s = r * g.k * 1.15,
        cy = b - s * 0.8 + (g.bump > 0 ? 3 * g.dpr : 0),
        gone = g.hp <= 0;
      x.globalAlpha = gone ? within(g.over / 1.3, 0, 1) * 0.5 : 1;
      x.fillStyle = '#0008';
      x.beginPath();
      x.ellipse(a, b, r * g.k * 1.2, r * g.k * TILT * 1.2, 0, 0, 7);
      x.fill();
      this.ring(g.spot, r * 1.2, dist(g.mouse, g.spot) <= r + 125 ? '#ff8f86' : '#ffffff40', 2.5);
      x.fillStyle = '#2a2733';
      x.strokeStyle = col;
      x.lineWidth = 3 * g.dpr;
      x.lineJoin = 'round';
      x.beginPath();
      x.moveTo(a - s * 0.55, cy - s * 0.5);
      x.lineTo(a - s * 1.05, cy - s * 1.25);
      x.lineTo(a - s * 0.12, cy - s * 0.86);
      x.lineTo(a + s * 0.12, cy - s * 0.86);
      x.lineTo(a + s * 1.05, cy - s * 1.25);
      x.lineTo(a + s * 0.55, cy - s * 0.5);
      x.quadraticCurveTo(a + s * 1.1, cy + s * 0.4, a + s * 0.35, cy + s * 0.85);
      x.lineTo(a, cy + s * 0.68);
      x.lineTo(a - s * 0.35, cy + s * 0.85);
      x.quadraticCurveTo(a - s * 1.1, cy + s * 0.4, a - s * 0.55, cy - s * 0.5);
      x.fill();
      x.stroke();
      x.fillStyle = g.bump > 0.05 ? '#fff' : col;
      for (const k of [-1, 1]) {
        x.beginPath();
        x.ellipse(a + k * s * 0.34, cy, s * 0.17, s * 0.09, k * 0.5, 0, 7);
        x.fill();
      }
      x.globalAlpha = 1;
      if (g.beam > 0) {
        x.strokeStyle = '#ffe9a8';
        x.lineWidth = 14 * g.dpr * (g.beam / 0.25);
        x.beginPath();
        x.moveTo(a, 0);
        x.lineTo(a, cy);
        x.stroke();
      }
      // Health at the top, as the game shows a target, with the mark where Smite kills
      const W = 560 * (g.k / 0.65),
        y = 44 * g.dpr,
        h = 24 * g.dpr,
        c = cv.width / 2;
      this.bar(c, y, W, h, g.hp / full, g.hp <= dmg ? '#ffd36b' : '#e2645a');
      x.fillStyle = '#fff';
      x.fillRect(c - W / 2 + (W * dmg) / full, y - 5 * g.dpr, 2 * g.dpr, h + 10 * g.dpr);
      this.say(`${Math.ceil(g.hp).toLocaleString('en')} / ${full.toLocaleString('en')}`, c, y + 17 * g.dpr, 15);
      this.say(name(), c, y - 12 * g.dpr, 14, '#c9c5d4');
      if (g.verdict) this.say(g.verdict[1], c, y + h + 34 * g.dpr, 20, g.verdict[0] ? '#7fe3bd' : '#ff8f86');
    },
    say(t, a, b, size, col = '#fff') {
      x.font = `700 ${size * g.dpr}px Inter, 'Segoe UI', sans-serif`;
      x.textAlign = 'center';
      x.lineWidth = 3 * g.dpr;
      x.strokeStyle = '#000a';
      x.strokeText(t, a, b);
      x.fillStyle = col;
      x.fillText(t, a, b);
    },
  };
  const frame = now => {
    if (tg != g || !cv.isConnected) {
      if (tg == g) tg = ground = null; // the page is gone, and so is what it needed
      return;
    }
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Clicks and keys arrive after the ping, like on a server
    while (g.queue.length && g.queue[0].at <= now) g.queue.shift().run();
    if (g.on && !g.wait) {
      // Small steps, so nothing jumps through a champion on a slow frame
      for (; dt > 0 && g.on; dt -= 0.004) {
        const d = Math.min(dt, 0.004);
        g.t += d;
        g.play.step(g, d);
      }
      const I = g.play
        .info(g)
        .map(([v, t]) => `<div><b>${v}</b><span>${t}</span></div>`)
        .join('');
      if (I != g.said) $('#tinfo').innerHTML = g.said = I;
    }
    if (g.follow) g.cam = { x: g.me.x - TR_W / 2, y: g.me.y - TR_H / 2 };
    keepWalking(g, now);
    const real = Math.min(0.1, (now - (g.drawn || now)) / 1000);
    g.drawn = now;
    g.flashRed -= real;
    g.beam -= real;
    // Every other tile is mirrored, so the ground goes on without a seam
    const pg = paintGround(cv.width, cv.height),
      [W, H] = [cv.width, cv.height],
      [ox, oy] = [g.cam.x * g.k, g.cam.y * g.k * TILT],
      [tx, ty] = [Math.floor(ox / W), Math.floor(oy / H)];
    for (let i = tx; i <= tx + 1; i++)
      for (let j = ty; j <= ty + 1; j++) {
        const [fx, fy] = [i & 1 ? -1 : 1, j & 1 ? -1 : 1];
        x.setTransform(fx, 0, 0, fy, Math.round(i * W - ox) + (fx < 0 ? W : 0), Math.round(j * H - oy) + (fy < 0 ? H : 0));
        x.drawImage(pg, 0, 0);
      }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = shade(W, H, x);
    x.fillRect(0, 0, W, H);
    for (const m of g.marks) {
      m.t -= real;
      if (m.say) D.say(m.say, ...D.at(m.x, m.y - (0.6 - m.t) * 60), 14, '#ffb0a8');
      else D.ring(m, 10 + m.t * 130, m.c || '#7fe3bd', 2.5);
    }
    g.marks = g.marks.filter(m => m.t > 0);
    g.play.draw(g, D);
    if (g.flashRed > 0) {
      x.fillStyle = `rgba(255,80,70,${g.flashRed})`;
      x.fillRect(0, 0, cv.width, cv.height);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function newRound(on) {
  const cv = $('#tcv'),
    set = trainSet();
  if (!cv) return;
  const dpr = Math.min(2, devicePixelRatio || 1),
    w = cv.clientWidth;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round((w * TR_H * TILT * dpr) / TR_W);
  tg = {
    name: set.game,
    play: PLAY[set.game],
    cv,
    dpr,
    k: cv.width / TR_W,
    t: 0,
    on,
    queue: [],
    marks: [],
    cam: { x: 0, y: 0 },
    mouse: { x: 0, y: 0 },
    flashRed: 0,
    beam: 0,
  };
  tg.play.start(tg);
  $('#tcover').hidden = on;
  cv.style.cursor = '';
  if (on) cv.focus({ preventScroll: true });
  $('#tinfo').innerHTML = '';
  trainLoop(tg);
}
function trainPause() {
  if (!tg?.on || tg.wait) return;
  tg.wait = true;
  cover(X('Paused', 'Durdu'), '', X('Continue', 'Devam'));
}
function trainGo() {
  if (tg?.on && tg.wait) {
    tg.wait = false;
    $('#tcover').hidden = true;
    tg.cv.focus({ preventScroll: true });
  } else newRound(true);
}
const spotOf = e => {
  const r = tg.cv.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * TR_W + tg.cam.x, y: ((e.clientY - r.top) / r.height) * TR_H + tg.cam.y };
};
const send = run => tg.queue.push({ at: performance.now() + S.train.ping, run });

function trainView() {
  const set = trainSet(),
    G = GAMES(),
    pick = (k, o, l) =>
      `<label class="tp">${l}<select data-tr="${k}">${o.map(([v, t]) => `<option value="${v}" ${v == set[k] ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`,
    keys = [
      ['d', X('Flash D, Smite F', 'Flash D, Smite F')],
      ['f', X('Flash F, Smite D', 'Flash F, Smite D')],
    ];
  document.title = X('Training', 'Antrenman') + ' – Feather';
  app.innerHTML = `<div class="row wrap" style="margin:14px 0;gap:12px 22px"><h1 style="font-size:34px">${X('Training', 'Antrenman')}</h1>${tabs(Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v[0]])), set.game, 'tg')}<div class="tps end">${
    set.game == 'kite'
      ? pick(
          'champ',
          Object.keys(SHOOTERS).map(i => [i, esc(Object.values(M.champs).find(c => c.i == i)?.n || i)]),
          X('Champion', 'Şampiyon'),
        ) +
        pick(
          'as',
          [0.8, 1, 1.2, 1.5, 2, 2.5].map(v => [v, f(v, 1)]),
          X('Attack speed', 'Saldırı hızı'),
        )
      : pick('flash', keys, X('Keys', 'Tuşlar'))
  }${pick(
    'ping',
    [0, 15, 30, 45, 60, 90].map(v => [v, v + ' ms']),
    'Ping',
  )}</div></div>
  <div class="tbox"><canvas id="tcv" tabindex="0" aria-label="${G[set.game][0]}"></canvas><div id="tinfo"></div><div id="tcover"></div></div><div id="tstat"></div>
  <p class="note">${X('Speeds, ranges and attack times are the ones of the live game. The ground and the monsters are our own. S stops, Esc ends the round. Your mouse feels as in League when Mouse Speed is at its default of 50 there.', 'Hızlar, menziller ve saldırı süreleri oyundakiyle aynı. Saha ve canavarlar bize ait. S durdurur, Esc turu bitirir. LoL’de fare hızı varsayılan 50 ise burada da aynı hissi verir.')}</p>`;
  newRound(false);
  cover(G[set.game][0], `<p>${G[set.game][1]}</p>`, X('Start', 'Başla'));
  trainStats();
}

app.addEventListener('contextmenu', e => e.target.closest('.tbox') && e.preventDefault());
app.addEventListener('pointerdown', e => {
  if (e.target.id != 'tcv' || !tg?.on || tg.wait) return;
  e.preventDefault();
  tg.cv.focus({ preventScroll: true });
  const g = tg,
    to = spotOf(e);
  if (e.button == 2) {
    g.held = true;
    g.aim = false;
    if (g.name != 'smite') g.marks.push({ ...to, t: 0.25, c: g.foe && dist(to, g.foe) < 120 ? '#ff8f86' : '' });
    send(() => g.play.order(g, to, false));
  } else if (e.button == 0 && g.aim) {
    g.aim = false;
    g.marks.push({ ...to, t: 0.25, c: '#ff8f86' });
    send(() => g.play.order(g, to, true));
  }
  g.cv.style.cursor = g.aim ? 'crosshair' : '';
});
addEventListener('pointerup', e => {
  if (tg && e.button == 2) tg.held = false;
});
addEventListener('pointermove', e => {
  if (!tg?.cv.isConnected) return;
  tg.last = { clientX: e.clientX, clientY: e.clientY };
  tg.mouse = spotOf(e);
});
/** Holding the right button keeps walking after the cursor, also when only the camera moves */
function keepWalking(g, now) {
  if (g.last) g.mouse = spotOf(g.last);
  if (!g.held || !g.on || g.wait || now - (g.sent || 0) < 60) return;
  const to = g.mouse;
  if (g.foe && dist(to, g.foe) < 120) return;
  g.sent = now;
  send(() => g.play.order(g, to, false));
}
addEventListener(
  'keydown',
  e => {
    if (route().a[0] != 'train' || !tg?.cv.isConnected || /INPUT|SELECT/.test(document.activeElement.tagName) || !menu.hidden) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.toLowerCase(),
      g = tg;
    if (k == ' ' && (!g.on || g.wait)) {
      e.preventDefault();
      e.stopPropagation();
      return trainGo();
    }
    if (!g.on || g.wait) return;
    if (k == 'escape') {
      e.preventDefault();
      return trainView();
    }
    if (!/^[a-z0-9 ]$/.test(k)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (k == 'a' && g.name == 'kite') {
      g.aim = true;
      g.cv.style.cursor = 'crosshair';
    } else send(() => g.play.key(g, k));
  },
  true,
);
addEventListener('blur', trainPause);
document.addEventListener('visibilitychange', () => document.hidden && trainPause());
app.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if ('tgo' in b.dataset) trainGo();
  else if (b.dataset.tg) {
    trainSet().game = b.dataset.tg;
    save();
    trainView();
  }
});
app.addEventListener('change', e => {
  const k = e.target.dataset.tr;
  if (!k) return;
  trainSet()[k] = k == 'ping' || k == 'as' ? +e.target.value : e.target.value;
  save();
  trainView();
});
