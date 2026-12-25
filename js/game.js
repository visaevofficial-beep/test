(() => {
const box = document.getElementById("sg"); if (!box) return;
const $ = s => box.querySelector(s), stage = $(".sg-stage"), cv = $("canvas"), g = cv.getContext("2d");
const over = $(".sg-over"), title = over.querySelector("h3"), note = over.querySelector("p"), go = $(".sg-go"), hud = $(".sg-hud"), full = $(".full-btn");
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[rnd(0, a.length - 1)];
const NAMES = ["Натуральные числа", "Целые числа", "Рациональные числа", "Иррациональные числа", "Число π"];
const GOAL = [8, 8, 8, 10], EVERY = [1.9, 1.1, 2.2, 1.2], CAP = [6, 9, 5, 10], PI = [1, 4, 1, 5, 9, 2, 6, 5, 3];
const joy = {x: 0, y: 0};
let past = [], rec = 0, rew = 0, hold, st = "menu", lvl = 0, keys = {}, target = null, ship, foes, shots, bits, rings, boss, bonus, lives, kills, cool, spawn, gift, inv, hole, t, last, W = 0, H = 0;

const soundBtn = $(".sg-sound"), buffers = {};
let audio = null, muted = true;
try { muted = localStorage.getItem("sg-sound") !== "on"; } catch (e) {}
soundBtn.setAttribute("aria-pressed", !muted);
// браузер разрешает звук только после нажатия
function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (muted || !AC) return;
  if (!audio) {
    audio = new AC();
    ["minus", "plus", "zero", "bounce", "hurt", "bonus", "hole", "win"].forEach(n => fetch(box.dataset.sounds + n + ".wav")
      .then(r => r.arrayBuffer()).then(a => audio.decodeAudioData(a, b => buffers[n] = b)).catch(() => {}));
  }
  audio.resume();
}
function sfx(n) {
  if (muted || !buffers[n]) return;
  const s = audio.createBufferSource(); s.buffer = buffers[n]; s.connect(audio.destination); s.start();
}
soundBtn.onclick = () => {
  muted = !muted; soundBtn.setAttribute("aria-pressed", !muted); soundBtn.blur(); unlock();
  try { localStorage.setItem("sg-sound", muted ? "off" : "on"); } catch (e) {}
};
function reset(level) {
  lvl = level; foes = []; shots = []; bits = []; rings = []; kills = t = inv = hole = 0; cool = {m: 0, p: 0}; hold = {m: 0, p: 0}; past = []; rec = 0; spawn = .5; gift = 6; lives = 3; bonus = target = null;
  ship = {x: W / 2, y: H * .8, r: 17};
  boss = lvl === 4 ? {ph: 1, x: W / 2, y: 90, q: 0, n: 0, time: 0, gun: 1, balls: [], turn: 0, size: 110, vx: 0, vy: 0} : null;
}
function show(h, p, b) { title.textContent = h; note.textContent = p; go.textContent = b; over.hidden = false; keys = {}; }
function play() { unlock(); over.hidden = true; st = "play"; target = null; go.blur(); stage.focus({preventScroll: true}); }
go.onclick = () => {
  if (st === "menu" || st === "end") reset(0);
  else if (st === "lost") reset(lvl);
  else if (st === "next") reset(lvl + 1);
  play();
};
const pause = () => { if (st === "play") { st = "pause"; show("Пауза", "Числа подождут.", "Продолжить"); } };

function foe() {
  const f = {t: "n", x: rnd(50, Math.max(51, W - 50)), y: -30, vx: 0, vy: 30 + lvl * 8 + rnd(0, 14)};
  if (lvl === 0) f.n = rnd(1, 9);
  if (lvl === 1) f.n = rnd(1, 9) * pick([1, -1]);
  if (lvl === 2) {
    let k;
    do {
      f.n = pick([6, 8, 10, 12, 15, 16, 18, 20, 24, 25, 27, 30, 32, 36, 45, 50, 64, 75, 81, 100, 125]);
      k = pick([...Array(f.n + 1).keys()].filter(i => i > 1 && f.n % i === 0 && f.n / i <= 9));
      f.d = k + pick([-3, -2, -1, 1, 2, 3, 4]);
    } while (f.d < 2 || gcd(f.n, f.d) > 1);
    f.n *= pick([1, -1]); f.t = "f"; f.vy = 60;
  }
  if (lvl === 3) {
    const side = pick([1, -1]);
    Object.assign(f, {t: "r", deg: pick([2, 2, 3, 3, 4, 5]), k: 1, m: rnd(2, 20), x: side > 0 ? -60 : W + 60, y: rnd(70, Math.max(71, H / 2)), vx: side * rnd(50, 80), vy: rnd(30, 60) * pick([1, -1])});
    if (f.deg % 2) f.k = pick([1, -1]);
    simplify(f);
  }
  foes.push(f);
}
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
const valueOf = f => f.t === "n" ? f.n : f.t === "f" ? f.n / f.d : f.k * Math.sign(f.m) * Math.abs(f.m) ** (1 / f.deg);
const sizeOf = f => Math.round(18 + Math.min(26, Math.sqrt(Math.abs(valueOf(f))) * 5));
const num = n => (n < 0 ? "−" : "") + Math.abs(n);
function label(f) {
  if (f.t === "n") return num(f.n);
  if (f.t === "f") return num(f.n) + "|" + num(f.d);
  return (f.k < 0 ? "−" : "") + (Math.abs(f.k) > 1 ? Math.abs(f.k) : "") + ({3: "³", 4: "⁴", 5: "⁵"}[f.deg] || "") + "√" + num(f.m);
}
// выносит множители из-под корня и понижает его степень
function simplify(f) {
  if (!f.m) { f.t = "n"; f.n = 0; return; }
  if (f.m < 0) { f.m = -f.m; f.k = -f.k; }
  for (let p = Math.round(f.m ** (1 / f.deg)); p > 1; p--) while (f.m % p ** f.deg === 0) { f.k *= p; f.m /= p ** f.deg; }
  if (f.deg === 4 && Number.isInteger(Math.sqrt(f.m))) { f.deg = 2; f.m = Math.sqrt(f.m); simplify(f); }
  if (f.m === 1) { f.t = "n"; f.n = f.k; }
}
function burst(x, y, k) { while (k--) { const a = Math.random() * 7, v = rnd(30, 220); bits.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + Math.random(), s: pick(["0", "0", "·", "×"])}); } }
function hit(f, s) {
  const step = s.k === "p" ? 1 : -1;
  if (f.t === "n") {
    if (!f.n && lvl === 1) return;
    if ((lvl === 0 || lvl === 4) && (!f.n || (!f.seek && !f.last && lvl === 4))) return;
    f.n = lvl === 0 || lvl === 4 ? Math.max(0, f.n + step) : f.n + step; f.z = f.n ? 0 : .45; return; }
  if (f.t === "f") {
    f.d += step; f.z = .7;
    if (!f.d) { st = "hole"; hole = 0; sfx("hole"); }
    return;
  }
  f.m += step; f.z = .7;
  if (f.m < 0 && f.deg % 2 === 0) { st = "rewind"; rew = 0; sfx("hole"); }
}
function fire(k, fresh) {
  if (cool[k] > 0 || st !== "play") return;
  cool[k] = .32 - Math.min(.22, hold[k] * .07); sfx(k === "m" ? "minus" : "plus");
  shots.push({k, fresh, x: ship.x, y: ship.y - ship.r, vy: -520});
}
function hurt() {
  if (inv > 0) return;
  inv = 1.2; lives--; sfx("hurt"); burst(ship.x, ship.y, 14);
  if (!lives) { st = "lost"; show("Не обнулилось", "Уровень " + (lvl + 1) + " можно пройти заново.", "Ещё раз"); }
}
const gap = (o, p) => Math.hypot(o.x - p.x, o.y - p.y);
const drop = k => bonus = {k, x: rnd(40, Math.max(41, W - 40)), y: -20, vy: 80};
function take() {
  const k = bonus.k; bonus = null; sfx("bonus"); burst(ship.x, ship.y, 12);
  if (k === "x⁻¹") foes.forEach(f => {
    if (f.t !== "f" || Math.abs(f.d) === 1) return;
    [f.n, f.d] = [f.d, f.n];
    if (Math.abs(f.d) === 1) { f.n *= f.d; f.t = "n"; }
  });
  if (k === "x²" || k === "x³") foes.forEach(f => {
    const e = k === "x²" ? 2 : 3, o = {...f};
    if (o.t === "n") o.n **= e;
    else { o.k **= e; o.m **= e; simplify(o); }
    // слишком большие результаты не применяются
    if (Math.abs(o.t === "n" ? o.n : o.k) <= 99 && (o.t === "n" || o.m <= 999)) Object.assign(f, o);
  });
  if (k === "≈") { boss.ph = 4; boss.time = 15; boss.balls = []; boss.vx = 460; boss.vy = 390; }
}
function steer(o, x, y, speed, dt) {
  const d = Math.hypot(x - o.x, y - o.y) || 1, v = Math.min(speed, d * 4), k = Math.min(1, dt * 6);
  o.vx += ((x - o.x) / d * v - o.vx) * k; o.vy += ((y - o.y) / d * v - o.vy) * k;
  o.x += o.vx * dt; o.y += o.vy * dt;
}
function bossStep(dt) {
  const b = boss; b.time -= dt;
  b.size += ((b.ph < 3 ? 110 : 40) - b.size) * Math.min(1, dt * 4);
  if (b.ph === 1) {
    if ((b.turn -= dt) <= 0) { b.turn = .3 + Math.random() * .9; b.tx = rnd(60, W - 60); b.ty = rnd(70, H * .35); b.sp = rnd(70, 300); }
    steer(b, b.tx, b.ty, b.sp, dt);
    if (b.q < PI.length && b.time <= 0) { foes.push({t: "n", n: PI[b.q++], x: b.x, y: b.y + 50, seek: true}); b.time = 3.3; }
    else if (b.q === PI.length && !foes.length) { b.ph = 2; b.time = 1.5; }
  }
  if (b.ph === 2) {
    steer(b, W / 2, 90, 170, dt);
    if (b.n < 9 && b.time <= 0) {
      rings.push({x: b.x, y: b.y, r: 40, a: .5 + Math.random() * 2.1}); b.time = 1.5;
      b.n++;
    }
    rings.forEach(o => {
      o.r += 120 * dt;
      const off = Math.abs(Math.atan2(ship.y - o.y, ship.x - o.x) - o.a);
      if (Math.abs(gap(ship, o) - o.r) < ship.r && off > .25) hurt();
    });
        if (b.n === 9 && rings.every(o => o.r > gap(ship, o) + ship.r)) { rings = []; b.ph = 3; b.time = 8; b.vx = 210; b.vy = 170; }
  }
  // бонус округления падает не сразу; пропущенный появится снова
  if (b.ph === 3 && b.time <= 0 && !bonus) { drop("≈"); b.time = 12; }
  if (b.ph >= 3 && b.ph <= 5) {
    const k = b.ph === 5 ? Math.max(0, b.time / 4) : 1;
    b.x += b.vx * k * dt; b.y += b.vy * k * dt;
    if (b.x < 30 || b.x > W - 30) { b.vx *= -1; b.x = Math.max(30, Math.min(W - 30, b.x)); }
    if (b.y < 40 || b.y > H - 30) { b.vy *= -1; b.y = Math.max(40, Math.min(H - 30, b.y)); }
    if (gap(ship, b) < ship.r + 22) hurt();
    if (b.ph < 5 && (b.gun -= dt) <= 0) {
      const fast = b.ph === 4;
      const a = Math.atan2(ship.y - b.y, ship.x - b.x) + (fast ? Math.random() - .5 : 0), v = fast ? 260 : 200;
      b.gun = fast ? .38 : 1.1;
      b.balls.push({x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, bounce: fast ? 1 : 0, r: rnd(5, 18)});
    }
    if (b.ph > 3 && b.time <= 0) {
      if (b.ph === 4) { b.ph = 5; b.time = 4; }
      else { b.ph = 6; foes.push({t: "n", n: 3, x: b.x, y: b.y, vx: 0, vy: 0, last: true}); }
    }
  }
  b.balls.forEach(o => { o.x += o.vx * dt; o.y += o.vy * dt;
    if (o.bounce && (o.x < o.r && o.vx < 0 || o.x > W - o.r && o.vx > 0)) { o.vx *= -1; o.bounce = 0; }
    if (o.bounce && (o.y < o.r && o.vy < 0 || o.y > H - o.r && o.vy > 0)) { o.vy *= -1; o.bounce = 0; }
    if (gap(o, ship) < ship.r + o.r - 2) { o.gone = true; hurt(); } });
  b.balls = b.balls.filter(o => !o.gone && o.x > -20 && o.x < W + 20 && o.y > -20 && o.y < H + 20);
  if (b.ph === 7 && b.time <= 0) { st = "end"; sfx("win"); show("The End", "π округлено, обнулено и рассыпалось.", "Сыграть заново"); }
}
const snap = () => ({t, kills, lives, spawn, gift, inv, ship: {...ship}, bonus: bonus && {...bonus}, foes: foes.map(f => ({...f})), shots: shots.map(s => ({...s}))});
function restore(p) {
  ({t, kills, lives, spawn, gift, inv} = p);
  ship = {...p.ship}; bonus = p.bonus && {...p.bonus}; foes = p.foes.map(f => ({...f})); shots = p.shots.map(s => ({...s}));
}
function update(dt) {
  if (lvl === 3 && (rec -= dt) <= 0) { rec = .05; past.push(snap()); while (past[0].t < t - 6) past.shift(); }
  t += dt; inv -= dt; cool.m -= dt; cool.p -= dt;
  const dx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + joy.x, dy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0) + joy.y;
  if (dx || dy) target = null;
  if (target) { const k = Math.min(1, dt * 12); ship.x += (target.x - ship.x) * k; ship.y += (target.y - ship.y) * k; }
  ship.x = Math.max(ship.r, Math.min(W - ship.r, ship.x + dx * 300 * dt));
  ship.y = Math.max(ship.r + 30, Math.min(H - ship.r, ship.y + dy * 300 * dt));
  for (const k of ["m", "p"]) { hold[k] = keys[k] ? hold[k] + dt : 0; if (keys[k]) fire(k); }
  if (!boss && (spawn -= dt) <= 0 && foes.length < CAP[lvl]) { foe(); spawn = EVERY[lvl]; }
  if ((lvl === 2 || lvl === 3) && !bonus && (gift -= dt) <= 0) { drop(lvl === 2 ? "x⁻¹" : pick(["x²", "x³"])); gift = 8; }
  for (const s of shots) {
    s.y += s.vy * dt; s.gone = s.y < -20 || s.y > H + 20;
    for (const f of foes) {
      const z = sizeOf(f);
      const full = textWidth(label(f), z), frac = f.t === "f";
      const wide = frac ? textWidth(num(f.d), z) / 2 + 4 : Math.max(18, full / 2 + 3);
      const cy = frac ? f.y + z * .7 : f.y, high = frac ? z * .6 : z * .7 + 6;
      if (s.gone || s.off || f.gone || Math.abs(f.x - s.x) > wide || Math.abs(cy - s.y) > high) continue;
      hit(f, s); s.gone = true;
    }
  }
  if (st !== "play") return;
  for (const f of foes) {
    if (f.z > 0 && (f.z -= dt) <= 0) {
      f.z = 0;
      if (f.t === "f") {
        const q = gcd(f.n, f.d); f.n /= q; f.d /= q;
        if (Math.abs(f.d) === 1) { f.n *= f.d; f.t = "n"; }
      }
      else if (f.t === "r") { simplify(f); if (f.t === "n" && !f.n) f.z = .01; }
      else {
        f.gone = true; kills++; sfx("zero"); burst(f.x, f.y, f.last ? 160 : 10);
        if (f.last) { boss.ph = 7; boss.time = 2.5; }
      }
    }
    if (f.seek) { const d = gap(f, ship) || 1; f.x += (ship.x - f.x) / d * 75 * dt; f.y += (ship.y - f.y) / d * 75 * dt; }
    else {
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (lvl === 3 && (f.x < 50 && f.vx < 0 || f.x > W - 50 && f.vx > 0)) f.vx *= -1;
      if (lvl === 3 && f.y < 50 && f.vy < 0 || (lvl === 2 || lvl === 3) && f.y > H - 25 && f.vy > 0 || lvl === 2 && f.y < 30 && f.vy < 0) f.vy *= -1;
    }
    if (!f.gone && !(f.t === "n" && !f.n) && gap(f, ship) < ship.r + 18) { if (!f.last) f.gone = true; hurt(); }
    else if (!f.gone && lvl < 2 && f.y > H + 15) { f.gone = true; hurt(); }
  }
  foes = foes.filter(f => !f.gone); shots = shots.filter(s => !s.gone);
  if (bonus) {
    bonus.y += bonus.vy * dt;
    if (gap(bonus, ship) < ship.r + 20) take();
    else if (bonus.y > H + 20) bonus = null;
  }
  if (st !== "play") return;
  if (boss) bossStep(dt);
  else if (kills >= GOAL[lvl]) { st = "next"; sfx("win"); show("Уровень пройден", "Дальше: " + NAMES[lvl + 1].toLowerCase() + ".", "Дальше"); }
}
const BLUE = "#2f7cf6", RED = "#e5484d", GREEN = "#22a55a";
// каждая буква: 7 строк по 5 точек, строка записана одним символом base32
const FONT = {"0": "ehjlphe", "1": "4c4444e", "2": "eh1248v", "3": "v2421he", "4": "26aiv22", "5": "vgu11he", "6": "68guhhe", "7": "v124888", "8": "ehhehhe", "9": "ehhf12c",
  "+": "044v440", "−": "000v000", "√": "7444kc4", "π": "0vaaaaj", "x": "00ha4ah", "×": "00ha4ah", "²": "c248e00", "¹": "4c44e00", "⁻": "00e0000", "½": "gik8m27", "≈": "0di0di0", "³": "c242c00", "⁴": "aae2200", "⁵": "e8c2c00", "·": "0004000"};
const textWidth = (s, size) => (s.length * 6 - 1) * size / 9;
function glyphs(s, x, y, p) {
  let left = x - (s.length * 6 - 1) * p / 2;
  for (const ch of s) {
    [...(FONT[ch] || "")].forEach((row, j) => { const bits = parseInt(row, 32); for (let i = 0; i < 5; i++) if (bits & (16 >> i)) g.fillRect(left + i * p, y + (j - 3.5) * p, p + .4, p + .4); });
    left += 6 * p;
  }
}
function text(s, x, y, size, color) {
  const p = size / 9, [a, b] = s.split("|");
  const paint = (dx, fill) => {
    g.fillStyle = fill;
    if (b === undefined) return glyphs(a, x + dx, y + dx, p);
    const w = Math.max(textWidth(a, size), textWidth(b, size));
    glyphs(a, x + dx, y - size * .55 + dx, p); glyphs(b, x + dx, y + size * .65 + dx, p); g.fillRect(x - w / 2 + dx, y + dx, w, p * .7);
  };
  if (color === "#fff") paint(p * .7, "#000");
  paint(0, color);
}
const SHIP = [".....#.....", "....###....", "....#o#....", "...#ooo#...", "...##o##...", ".#.#####.#.", ".#########.", "###########", "##.#####.##", "#...*.*...#", "....*.*...."];
const HEART = [".##.##.", "#o#####", "#######", ".#####.", "..###..", "...#..."];
function sprite(rows, x, y, p, colors) {
  const x0 = x - rows[0].length * p / 2, y0 = y - rows.length * p / 2;
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") { g.fillStyle = colors[ch]; g.fillRect(x0 + i * p, y0 + j * p, p + .5, p + .5); } }));
}
const DIGITS = "111101101101111 010110010010111 111001111100111 111001111001111 101101111001001 111100111001111 111100111101111 111001001001001 111101111101111 111101111001111".split(" ").map(d => d.match(/.../g).map(r => r.replace(/1/g, "#").replace(/0/g, ".")));
const AIM = ["..###..", ".#...#.", "#..#..#", "#.###.#", "#..#..#", ".#...#.", "..###.."];
function draw() {
  const css = getComputedStyle(stage), c = n => css.getPropertyValue("--" + n).trim();
  const ink = c("ink"), accent = c("accent"), line = c("line");
  g.clearRect(0, 0, W, H);
  g.fillStyle = line;
  for (let x = 16; x < W; x += 32) for (let y = (t * 20) % 32; y < H; y += 32) g.fillRect(x, y, 2, 2);
  if (st === "menu" || !over.hidden) return;
  for (const f of foes) {
    const v = valueOf(f), z = sizeOf(f);
    text(label(f), f.x, f.y, z, v > 0 ? BLUE : v < 0 ? RED : "#fff");
  }
  for (const q of shots) text(q.k === "p" ? "+" : "−", q.x, q.y, 24, q.k === "p" ? BLUE : RED);
  g.strokeStyle = accent; g.lineWidth = 4;
  if (boss) {
    for (const o of rings) { g.beginPath(); g.arc(o.x, o.y, o.r, o.a + .25, o.a - .25 + Math.PI * 2); g.stroke(); }
    for (const o of boss.balls) { g.beginPath(); g.arc(o.x, o.y, o.r, 0, 7); g.stroke(); }
    if (boss.ph < 6) text("π", boss.x, boss.y, boss.size, BLUE);
  }
  if (bonus) { g.lineWidth = 2; g.beginPath(); g.arc(bonus.x, bonus.y, 22, 0, 7); g.stroke(); text(bonus.k, bonus.x, bonus.y, 20, accent); }
  for (const p of bits) { g.globalAlpha = Math.max(0, Math.min(1, p.life)); text(p.s, p.x, p.y, 16, accent); }
  g.globalAlpha = inv > 0 && Math.sin(inv * 30) > 0 ? .3 : 1;
  const red = c("red") || "#ff0000", flame = c("orange") || "#ff8a00";
  sprite(SHIP, ship.x, ship.y, ship.r / 5.5, {"#": accent, o: ink, "*": t * 12 % 2 < 1 ? flame : red});
  g.globalAlpha = 1;
  for (let i = 0; i < 3; i++) sprite(HEART, 30 + i * 28, 56, 3, {"#": i < lives ? red : line, o: i < lives ? "#fff" : line});
  g.globalAlpha = 1;
  if (!boss) {
    sprite(AIM, 128, 56, 3, {"#": GREEN});
    [...String(Math.max(0, GOAL[lvl] - kills)).padStart(2, "0")].forEach((n, i) => sprite(DIGITS[n], 152 + i * 14, 56, 4, {"#": ink}));
  }
  if (st === "rewind") { g.globalAlpha = .15; g.fillStyle = BLUE; g.fillRect(0, 0, W, H); g.globalAlpha = 1; text("−" + Math.ceil(6 * (1 - rew / 2)), W / 2, H / 2, 60, BLUE); }
  if (st === "hole") { g.fillStyle = "#000"; g.beginPath(); g.arc(W / 2, H / 2, hole * hole * Math.hypot(W, H) / 7, 0, 7); g.fill(); }
}
function frame(now) {
  const dt = Math.min(.04, (now - last) / 1000 || 0); last = now;
  if (st === "play") update(dt);
  if (st === "rewind") {
    rew += dt;
    restore(past[Math.max(0, Math.round((1 - rew / 2) * (past.length - 1)))]);
    if (rew >= 2) { restore(past[0]); shots = []; past = []; rec = 0; keys = {}; target = null; st = "play"; }
  }
  if (st === "hole") {
    hole += dt;
    [ship, ...foes, ...shots].forEach(o => { o.x += (W / 2 - o.x) * dt * 3; o.y += (H / 2 - o.y) * dt * 3; });
    if (hole > 2) { st = "lost"; show("Ошибка: деление на ноль", "Игра окончена. Уровень можно пройти заново.", "Ещё раз"); }
  }
  stage.classList.toggle("playing", st === "play");
  for (const p of bits) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  bits = bits.filter(p => p.life > 0);
  draw();
  hud.textContent = st === "menu" ? "" : `Уровень ${lvl + 1}: ${NAMES[lvl]}`;
  requestAnimationFrame(frame);
}
new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight, d = devicePixelRatio || 1;
  if (ship && W) { ship.x *= w / W; ship.y *= h / H; foes.forEach(f => f.x *= w / W); }
  W = w; H = h; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
}).observe(stage);

const MAP = {KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r", Minus: "m", Equal: "p"};
const press = k => { keys[k] = true; if (k === "m" || k === "p") fire(k, true); };
addEventListener("keydown", e => { const k = MAP[e.code]; if (st === "play" && k && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (!e.repeat) press(k); } });
addEventListener("keyup", e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
const point = (e, up) => { const r = cv.getBoundingClientRect(); target = {x: e.clientX - r.left, y: e.clientY - r.top - up}; };
stage.addEventListener("pointermove", e => { if (st === "play" && e.pointerType === "mouse") point(e, 0); });
cv.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" && st === "play") { e.preventDefault(); cv.setPointerCapture(e.pointerId); point(e, 60); } });
cv.addEventListener("pointermove", e => { if (e.pointerType !== "mouse" && cv.hasPointerCapture(e.pointerId)) point(e, 60); });
cv.addEventListener("mousedown", e => { if (st === "play" && (e.button === 0 || e.button === 2)) { e.preventDefault(); press(e.button ? "p" : "m"); } });
addEventListener("mouseup", e => { if (e.button === 0) keys.m = false; if (e.button === 2) keys.p = false; });
stage.addEventListener("contextmenu", e => e.preventDefault());
addEventListener("blur", pause);
document.addEventListener("pointerdown", e => { if (!box.contains(e.target)) pause(); });
new IntersectionObserver(es => { if (!es[0].isIntersecting) pause(); }, {threshold: .2}).observe(stage);
box.querySelectorAll("[data-k]").forEach(b => {
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(b.dataset.k); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys[b.dataset.k] = false;
});

// джойстик и ручка панели (телефон)
const stick = $(".sg-joy"), knob = stick.querySelector("span");
function steerJoy(e) {
  const r = stick.getBoundingClientRect(), R = r.width / 2 || 1;
  let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
  const d = Math.max(1, Math.hypot(x, y)); joy.x = x / d; joy.y = y / d; target = null;
  knob.style.transform = `translate(${-50 + joy.x * 75}%,${-50 + joy.y * 75}%)`;
}
stick.onpointerdown = e => { e.preventDefault(); stick.setPointerCapture(e.pointerId); steerJoy(e); };
stick.onpointermove = e => { if (stick.hasPointerCapture(e.pointerId)) steerJoy(e); };
stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = () => { joy.x = joy.y = 0; knob.style.transform = ""; };
function setFull(on) {
  box.classList.toggle("is-full", on); document.documentElement.classList.toggle("graph-full", on);
  full.setAttribute("aria-pressed", on); full.setAttribute("aria-label", on ? full.dataset.labelOff : full.dataset.labelOn);
  full.querySelector("path").setAttribute("d", on ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5");
  const d = document, f = on ? box.requestFullscreen || box.webkitRequestFullscreen : (d.fullscreenElement || d.webkitFullscreenElement) && (d.exitFullscreen || d.webkitExitFullscreen);
  if (f) Promise.resolve(f.call(on ? box : d)).catch(() => {});
}
full.onclick = () => { setFull(!box.classList.contains("is-full")); full.blur(); };
const sync = () => { if (!(document.fullscreenElement || document.webkitFullscreenElement) && box.classList.contains("is-full")) setFull(false); };
document.addEventListener("fullscreenchange", sync); document.addEventListener("webkitfullscreenchange", sync);
addEventListener("keydown", e => { if (e.code === "Escape" && box.classList.contains("is-full")) setFull(false); });
reset(0); requestAnimationFrame(frame);
})();
