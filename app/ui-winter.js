// Winter look: cold colors and light snow. Off with "Reduce effects", and paused while Feather is not in front
const isWinter = () => S.winter == 'on' || (S.winter == 'auto' && [11, 0, 1].includes(new Date().getMonth()));
const snow = { flakes: [], timer: 0 };
function winter() {
  const on = isWinter(),
    fall = on && !S.lite && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.toggle('winter', on);
  let c = $('#snow');
  if (!fall) {
    clearInterval(snow.timer);
    snow.timer = 0;
    c?.remove();
    return;
  }
  if (snow.timer) return;
  if (!c) {
    c = document.createElement('canvas');
    c.id = 'snow';
    document.body.prepend(c);
  }
  const x = c.getContext('2d'),
    size = () => ((c.width = innerWidth), (c.height = innerHeight));
  size();
  onresize = size;
  snow.flakes = Array.from({ length: 70 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.6 + Math.random() * 2,
    p: Math.random() * 6.3,
  }));
  // 25 frames a second is enough for snow and keeps the graphics card free for the game
  snow.timer = setInterval(() => {
    if (document.hidden || !document.hasFocus()) return;
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = '#e8f4ff';
    for (const f of snow.flakes) {
      f.y += (0.5 + f.r * 0.45) / 900;
      f.p += 0.015;
      if (f.y > 1.02) Object.assign(f, { y: -0.02, x: Math.random() });
      x.globalAlpha = 0.25 + f.r * 0.2;
      x.beginPath();
      x.arc((f.x + Math.sin(f.p) * 0.008) * c.width, f.y * c.height, f.r, 0, 7);
      x.fill();
    }
  }, 40);
}
