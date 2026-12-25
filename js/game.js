(() => {
const box = document.getElementById("sg"); if (!box) return;
const $ = s => box.querySelector(s), stage = $(".sg-stage"), cv = $("canvas"), g = cv.getContext("2d");
const over = $(".sg-over"), title = over.querySelector("h3"), note = over.querySelector("p"), go = $(".sg-go"), hud = $(".sg-hud"), full = $(".full-btn");
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[rnd(0, a.length - 1)];
const NAMES = ["Натуральные числа", "Целые числа", "Рациональные числа", "Иррациональные числа", "Комплексные числа", "Бесконечность"];
const GOAL = [8, 10, 10, 10, 10];
// цепочки упрощения до нуля; «a|b» рисуется дробью
const IRR = [["√50","5√2","3√2","√2","0"], ["∛54","3∛2","∛2","0"], ["∜32","2∜2","∜2","0"], ["√8+√2","3√2","√2","0"], ["√27−√3","2√3","√3","0"], ["π+e","π","π−3","0"], ["2π|3","π|3","π|6","0"], ["1+√5|2","√5|2","√5−2","0"], ["e²","e","e−2","0"]];
const CPX = [["(2+3i)²","−5+12i","12i","i","0"], ["1+i|1−i","i","0"], ["e^(iπ)","−1","0"], ["√−16","4i","2i","i","0"], ["|3+4i|","5","3","1","0"], ["(1+i)⁴","−4","−2","0"], ["3−2i|i","−2−3i","−3i","−i","0"], ["2e^(iπ/2)","2i","i","0"]];
let st = "menu", lvl = 0, keys = {}, ship, foes, shots, bits, boss, bonus, lives, kills, shot, cool, spawn, t, last, W = 0, H = 0;

function reset(level) {
  lvl = level; foes = []; shots = []; bits = []; kills = shot = cool = t = 0; spawn = .5; lives = 3; bonus = null;
  ship = {x: W / 2, y: H * .76};
  boss = lvl === 5 ? {x: W / 2, y: 120, hits: 0, flash: 0, zero: false, cross: false, dead: 0, armed: false} : null;
}
function show(h, p, b) { title.textContent = h; note.textContent = p; go.textContent = b; over.hidden = false; keys = {}; }
function play() { over.hidden = true; st = "play"; go.blur(); stage.focus({preventScroll: true}); }
go.onclick = () => {
  if (st === "menu" || st === "end") reset(0);
  else if (st === "lost") reset(lvl);
  else if (st === "next") reset(lvl + 1);
  play();
};
const pause = () => { if (st === "play") { st = "pause"; show("Пауза", "Числа подождут.", "Продолжить"); } };

function foe() {
  const f = {x: rnd(45, Math.max(46, W - 45)), y: -30, vy: 28 + lvl * 3 + rnd(0, 14)};
  if (lvl === 0) f.n = rnd(1, 5);
  if (lvl === 1) f.n = rnd(1, 4) * pick([1, -1]);
  if (lvl === 2) { f.n = rnd(1, 4) * pick([1, -1]); f.d = rnd(2, 7); }
  if (lvl > 2) { f.c = pick(lvl === 3 ? IRR : CPX); f.i = 0; }
  foes.push(f);
}
const label = f => f.c ? f.c[f.i] : (f.n < 0 ? "−" : "") + Math.abs(f.n) + (f.d && f.n ? "|" + f.d : "");
function burst(x, y, k) { while (k--) { const a = Math.random() * 7, v = rnd(30, 220); bits.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + Math.random(), s: pick(["0", "0", "·", "×"])}); } }
function hit(f, kind) {
  if (f.c) f.i++;
  else if (kind === "+") { if (f.n < 0) f.n++; }
  else if (kind === "−") { if (f.n > 0) f.n--; }
  else { f.n -= Math.sign(f.n); f.d++; }
  if (f.c ? f.i === f.c.length - 1 : !f.n) { f.gone = true; kills++; burst(f.x, f.y, 10); }
}
function bossHit(kind) {
  boss.flash = .15; boss.hits++;
  if (kind === "×") boss.cross = true;
  if (kind === "0") boss.zero = true;
  if (boss.cross && boss.zero && !boss.dead) { boss.dead = .01; burst(boss.x, boss.y, 120); }
}
function fire() {
  const x = ship.x, y = ship.y - 22;
  const kind = boss ? (boss.armed ? ["×", "0"][shot % 2] : ["−", "+", "÷", "laser", "wave"][shot % 5]) : ["−", ["+", "−"][shot % 2], "÷", "laser", "wave"][lvl];
  shot++; cool = {"÷": .16, laser: .4, wave: .55}[kind] || .26;
  if (kind === "laser") {
    shots.push({kind, x, y, life: .12});
    foes.forEach(f => { if (f.y < y && Math.abs(f.x - x) < 34) hit(f, kind); });
    if (boss && Math.abs(boss.x - x) < 80) bossHit(kind);
  } else shots.push({kind, x, y, r: 12, seen: new Set()});
}
function hurt() {
  lives--; burst(ship.x, ship.y, 14);
  if (!lives) { st = "lost"; show("Не обнулилось", "Уровень " + (lvl + 1) + " можно пройти заново.", "Ещё раз"); }
}
function update(dt) {
  t += dt; cool -= dt;
  const dx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), dy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
  ship.x = Math.max(22, Math.min(W - 22, ship.x + dx * 300 * dt));
  ship.y = Math.max(H * .35, Math.min(H - 30, ship.y + dy * 300 * dt));
  if (keys.f && cool <= 0 && !(boss && boss.dead)) fire();
  if (!boss && (spawn -= dt) <= 0) { foe(); spawn = Math.max(1, 1.9 - lvl * .15); }
  for (const s of shots) {
    if (s.kind === "laser") { s.life -= dt; s.gone = s.life <= 0; continue; }
    const wave = s.kind === "wave";
    if (wave) { s.r += 320 * dt; s.gone = s.r > H; } else { s.y -= (s.kind === "÷" ? 760 : 460) * dt; s.gone = s.y < -20; }
    const touch = (o, size) => {
      const ax = o.x - s.x, ay = o.y - s.y;
      if (!wave) return Math.abs(ax) < size && Math.abs(ay) < size;
      return Math.abs(Math.hypot(ax, ay) - s.r) < size * .7 && -ay > Math.abs(ax) * .55;
    };
    for (const f of foes) if (!s.gone && !f.gone && !s.seen.has(f) && touch(f, 30)) { s.seen.add(f); hit(f, s.kind); s.gone = !wave; }
    if (boss && !s.gone && !s.seen.has(boss) && touch(boss, 70)) { s.seen.add(boss); bossHit(s.kind); s.gone = !wave; }
  }
  for (const f of foes) {
    f.y += f.vy * dt;
    if (!f.gone && (f.y > H + 10 || Math.hypot(f.x - ship.x, f.y - ship.y) < 34)) { f.gone = true; hurt(); }
  }
  foes = foes.filter(f => !f.gone); shots = shots.filter(s => !s.gone);
  if (boss) {
    boss.x = W / 2 + Math.sin(t * .8) * Math.max(0, W / 2 - 90); boss.flash -= dt;
    if (!boss.armed && !bonus && boss.hits >= 10) bonus = {x: rnd(40, W - 40), y: boss.y};
    if (bonus) {
      bonus.y += 90 * dt;
      if (Math.hypot(bonus.x - ship.x, bonus.y - ship.y) < 40) { boss.armed = true; bonus = null; shot = 0; }
      else if (bonus.y > H + 20) bonus = null;
    }
    if (boss.dead && (boss.dead += dt) > 3) { st = "end"; show("The end", "Даже бесконечность, умноженная здесь на ноль, стала нулём.", "Сыграть заново"); }
  } else if (st === "play" && kills >= GOAL[lvl]) { st = "next"; show("Уровень пройден", "Дальше: " + NAMES[lvl + 1].toLowerCase() + ".", "Дальше"); }
}
function text(s, x, y, size, color) {
  g.fillStyle = g.strokeStyle = color; g.font = `800 ${size}px font2,system-ui,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  const [a, b] = s.length > 1 && !s.startsWith("|") ? s.split("|") : [s];
  if (b === undefined) return g.fillText(s, x, y);
  const w = Math.max(g.measureText(a).width, g.measureText(b).width);
  g.fillText(a, x, y - size * .6); g.fillText(b, x, y + size * .7); g.fillRect(x - w / 2, y, w, 2);
}
function draw() {
  const css = getComputedStyle(stage), c = n => css.getPropertyValue("--" + n).trim();
  const ink = c("ink"), accent = c("accent"), line = c("line");
  g.clearRect(0, 0, W, H);
  g.fillStyle = line;
  for (let x = 16; x < W; x += 32) for (let y = (t * 20) % 32; y < H; y += 32) g.fillRect(x, y, 2, 2);
  if (st === "menu" || !over.hidden) return;
  for (const f of foes) text(label(f), f.x, f.y, f.c ? 20 : 26, ink);
  for (const s of shots) {
    g.strokeStyle = accent; g.lineWidth = 4;
    if (s.kind === "laser") { g.fillStyle = accent; g.fillRect(s.x - 3, 0, 6, s.y); }
    else if (s.kind === "wave") { g.beginPath(); g.arc(s.x, s.y, s.r, Math.PI * 1.17, Math.PI * 1.83); g.stroke(); }
    else text(s.kind, s.x, s.y, 24, accent);
  }
  if (boss && boss.dead < 1.8) {
    g.save(); g.translate(boss.x, boss.y);
    if (boss.dead) { g.rotate(boss.dead * boss.dead * 3); g.scale(1 + boss.dead * .4, 1 + boss.dead * .4); g.globalAlpha = 1 - boss.dead / 1.8; }
    text(boss.dead > .7 ? "0" : "∞", 0, 0, 150, boss.flash > 0 || boss.dead ? accent : ink); g.restore();
  }
  if (bonus) { g.strokeStyle = accent; g.lineWidth = 2; g.beginPath(); g.arc(bonus.x, bonus.y, 24, 0, 7); g.stroke(); text("×0", bonus.x, bonus.y, 22, accent); }
  for (const p of bits) { g.globalAlpha = Math.max(0, Math.min(1, p.life)); text(p.s, p.x, p.y, 16, accent); }
  g.globalAlpha = 1;
  g.save(); g.translate(ship.x, ship.y); g.fillStyle = accent; g.beginPath(); g.moveTo(0, -22); g.lineTo(18, 16); g.lineTo(0, 8); g.lineTo(-18, 16); g.closePath(); g.fill(); g.strokeStyle = ink; g.lineWidth = 2; g.stroke(); g.restore();
}
function frame(now) {
  const dt = Math.min(.04, (now - last) / 1000 || 0); last = now;
  if (st === "play") update(dt);
  for (const p of bits) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  bits = bits.filter(p => p.life > 0);
  draw();
  hud.textContent = st === "menu" ? "" : `Уровень ${lvl + 1}: ${NAMES[lvl]}. Жизни: ${lives}` + (boss ? (boss.armed ? ". Огонь: × и 0" : "") : `. Нулей: ${kills}/${GOAL[lvl]}`);
  requestAnimationFrame(frame);
}
new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight, d = devicePixelRatio || 1;
  if (ship && W) { ship.x *= w / W; ship.y *= h / H; foes.forEach(f => f.x *= w / W); }
  W = w; H = h; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
}).observe(stage);

const MAP = {KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r", Space: "f"};
addEventListener("keydown", e => { if (st === "play" && MAP[e.code]) { e.preventDefault(); keys[MAP[e.code]] = true; } });
addEventListener("keyup", e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener("blur", pause);
document.addEventListener("pointerdown", e => { if (!box.contains(e.target)) pause(); });
new IntersectionObserver(es => { if (!es[0].isIntersecting) pause(); }, {threshold: .2}).observe(stage);
box.querySelectorAll("[data-k]").forEach(b => {
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[b.dataset.k] = true; };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys[b.dataset.k] = false;
  b.oncontextmenu = e => e.preventDefault();
});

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
