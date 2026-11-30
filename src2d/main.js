// Jingle Flip 2D sprite tables: UI glue, rendering, input and sound.
import { Engine, PPM } from "./engine.js";
import { TABLES, W, H, UPPER_L, FLIPPERS } from "./tables.js";
import { Pix, mkCanvas } from "./pix.js";
import { buildBackground, paintRamp, ballSprite, shadowSprite, bumperSprites, flipperSprites } from "./art.js";
import { TABLES0 } from "./tables.js";
import { baseChains, baseSlings } from "./tables.js";

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString("en-US");
const SEL_KEY = "jingleflip_table";
const TABLE_IDS = ["3d", ...TABLES.map(t => t.id)];

// ---------- sound ----------
let actx = null;
function audio() {
  try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch (e) {}
  return actx;
}
function tone(f0, f1, dur, type = "square", vol = 0.06, delay = 0) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.08) {
  const a = audio(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(a.destination); s.start();
}
const BELLS = [784, 659, 523, 392];
const SFX = {
  bumper: () => { tone(520, 900, 0.09, "square", 0.05); tone(1560, 1560, 0.05, "triangle", 0.03); },
  rudolph: () => { tone(300, 1200, 0.22, "sawtooth", 0.05); tone(1568, 1568, 0.2, "triangle", 0.05, 0.05); },
  sling: () => { noise(0.07, 0.07); tone(180, 90, 0.07, "square", 0.04); },
  flip: () => tone(110, 55, 0.07, "sine", 0.12),
  target: () => tone(660, 990, 0.1, "triangle", 0.07),
  lane: () => tone(988, 1318, 0.12, "triangle", 0.06),
  spin: () => tone(1400, 1200, 0.03, "square", 0.025),
  ramp: () => BELLS.slice().reverse().forEach((f, i) => tone(f, f, 0.14, "triangle", 0.06, i * 0.07)),
  scoop: () => tone(200, 80, 0.2, "sawtooth", 0.05),
  lock: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.12, "triangle", 0.07, i * 0.08)),
  eject: () => tone(150, 600, 0.12, "square", 0.05),
  launch: () => { noise(0.2, 0.06); tone(120, 500, 0.25, "sawtooth", 0.04); },
  drain: () => tone(400, 60, 0.6, "sawtooth", 0.07),
  save: () => [784, 988, 1175].forEach((f, i) => tone(f, f, 0.1, "triangle", 0.06, i * 0.07)),
  mission: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.16, "triangle", 0.07, i * 0.09)),
  multiball: () => [392, 523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, f, 0.18, "triangle", 0.07, i * 0.1)),
  tilt: () => tone(90, 70, 0.6, "sawtooth", 0.1),
  bonus: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.2, "triangle", 0.06, i * 0.14)),
};
const vib = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };

// ---------- state ----------
const G = { active: false, def: null, eng: null, art: null, paused: false, held: new Map(), pulling: false, pull: 0, camY: 0, popups: [], parts: [], t: 0, last: 0, raf: 0, toastT: 0, doneShown: false };
let sel = "3d";
try { const v = localStorage.getItem(SEL_KEY); if (TABLE_IDS.includes(v)) sel = v; } catch (e) {}

const artCache = {};
function getArt(id) {
  if (artCache[id]) return artCache[id];
  const def = TABLES.find(t => t.id === id), def0 = TABLES0.find(t => t.id === id);
  const a = {
    bg: buildBackground(def0, baseChains(0), baseSlings(0), def),
    ramp: paintRamp(def), ball: ballSprite(), shadow: shadowSprite(),
    bumpers: bumperSprites(def), fl: flipperSprites(def, FLIPPERS[0]), flU: flipperSprites(def, UPPER_L),
  };
  return (artCache[id] = a);
}

// ---------- DOM ----------
let canvas, ctx, pix, Hv = 400, scale = 2;
function ensureCanvas() {
  if (canvas) return;
  canvas = document.createElement("canvas"); canvas.id = "pb2d"; canvas.setAttribute("aria-label", "2D pinball table");
  canvas.style.cssText = "position:absolute;top:0;display:none;image-rendering:pixelated;image-rendering:crisp-edges;touch-action:none;";
  $("stage").insertBefore(canvas, $("gl").nextSibling);
  ctx = canvas.getContext("2d"); ctx.imageSmoothingEnabled = false; pix = new Pix(ctx);
  const st = document.createElement("style");
  st.textContent = `
    .mode2d #pads{display:none}.mode2d #viewBtn{display:none}.mode2d #gl{display:none}.mode2d #pb2d{display:block!important}
    .mode2d #stage{background:#05060a}
    #tblPick{margin:2px 0 10px;text-align:left}
    #tblPick .tph{font:800 11px Nunito,sans-serif;letter-spacing:.14em;color:var(--red);text-align:center;margin-bottom:6px}
    #tblPick .tp{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin:5px 0;padding:9px 14px;border-radius:14px;border:2px solid var(--pine);background:#fff;color:#2B1A12;font:800 14px Nunito,sans-serif;text-align:left;cursor:pointer}
    #tblPick .tp small{display:block;font-weight:600;font-size:11px;opacity:.7;margin-top:1px}
    #tblPick .tp .tg{font-size:10px;letter-spacing:.1em;padding:3px 8px;border-radius:999px;background:var(--gold);color:var(--deep);white-space:nowrap}
    #tblPick .tp.on{background:var(--pine);color:var(--snow)}`;
  document.head.appendChild(st);
}

function layout() {
  if (!canvas) return;
  const st = $("stage"), sw = Math.max(1, st.clientWidth), sh = Math.max(1, st.clientHeight);
  scale = Math.min(sw / W, sh / 300);
  Hv = Math.min(H, Math.max(150, Math.ceil(sh / scale)));
  canvas.width = W; canvas.height = Hv;
  canvas.style.width = W * scale + "px"; canvas.style.height = Hv * scale + "px";
  canvas.style.left = Math.max(0, (sw - W * scale) / 2) + "px";
  ctx.imageSmoothingEnabled = false;
}

function toast(txt, ms = 1600) {
  const e = $("toast"); e.textContent = txt; e.classList.add("show");
  clearTimeout(G.toastT); G.toastT = setTimeout(() => e.classList.remove("show"), ms);
}
function card(html) { $("card").innerHTML = html; $("overlay").classList.add("show"); }
function hideCard() { $("overlay").classList.remove("show"); }

// ---------- game flow ----------
function start(id) {
  ensureCanvas();
  const def = TABLES.find(t => t.id === id) || TABLES[0];
  G.def = def; G.art = getArt(def.id);
  const first = !G.eng || G.eng.def !== def;
  if (first) { G.eng = new Engine(def, onEvent); } else G.eng.reset();
  G.active = true; G.paused = false; G.popups = []; G.parts = []; G.held.clear(); G.pulling = false; G.doneShown = false;
  window.__jf2dActive = true;
  $("app").classList.add("mode2d");
  hideCard(); layout();
  G.camY = H - Hv; G.last = performance.now();
  $("score").textContent = "0"; $("ballN").textContent = "1/3"; $("mult").textContent = "×1";
  window.JFLB && JFLB.start();
  toast(def.name.toUpperCase(), 1500);
  cancelAnimationFrame(G.raf); G.raf = requestAnimationFrame(loop);
}

function goHome() {
  G.active = false; window.__jf2dActive = false; cancelAnimationFrame(G.raf);
  $("app").classList.remove("mode2d");
  $("meter").classList.remove("show"); $("toast").classList.remove("show");
  hideCard();
  window.dispatchEvent(new Event("resize"));
  if (window.__jfTitle) window.__jfTitle();
}

function gameOver(score) {
  if (G.doneShown) return; G.doneShown = true;
  const key = "jingleflip_high_" + G.def.id; let high = 0;
  try { high = +localStorage.getItem(key) || 0; } catch (e) {}
  const nh = score > high; if (nh) { high = score; try { localStorage.setItem(key, String(high)); } catch (e) {} }
  card(`
    <div class="eyebrow">${nh ? "NEW HIGH SCORE" : "GAME OVER"} · ${G.def.name.toUpperCase()}</div>
    <h1>Merry Christmas!</h1>
    <div class="big">${fmt(score)}</div>
    <p>Table high score ${fmt(high)}</p>
    <div id="lbBox"></div>
    <button class="btn" id="againBtn">Play again</button>
    <button class="btn alt" id="homeBtn">Home</button>`);
  $("againBtn").onclick = () => start(G.def.id);
  $("homeBtn").onclick = goHome;
  window.JFLB && JFLB.over({ score });
}

function setPaused(p) {
  if (!G.active || G.eng.state === "over") return;
  G.paused = p;
  if (p) {
    releaseAll();
    card(`
    <div class="eyebrow">PAUSED</div>
    <h1>Take a breather</h1>
    <button class="btn" id="resumeBtn">Resume</button>
    <button class="btn alt" id="restartBtn">Restart game</button>
    <button class="btn alt" id="quitBtn">Quit to home</button>`);
    $("resumeBtn").onclick = () => setPaused(false);
    $("restartBtn").onclick = () => start(G.def.id);
    $("quitBtn").onclick = goHome;
  } else { hideCard(); G.last = performance.now(); }
}

function releaseAll() {
  G.held.clear(); G.eng.setFlipper("L", false); G.eng.setFlipper("R", false);
  if (G.pulling) { G.pulling = false; $("meter").classList.remove("show"); }
}

function onEvent(type, d) {
  const e = G.eng;
  switch (type) {
    case "bumper": SFX.bumper(); vib(8); burst(e.def.bumpers[d.i], 6); break;
    case "rudolph": SFX.rudolph(); vib(14); burst(e.def.bumpers[d.i], 12, "#ff5a5a"); toast("RUDOLPH!", 700); break;
    case "sling": SFX.sling(); vib(6); break;
    case "flip": SFX.flip(); break;
    case "target": SFX.target(); vib(8); break;
    case "bank": SFX.mission(); toast(`${d.letters.split("").join("-")}! MULTIPLIER ×${e.mult}`, 1800); break;
    case "lane": SFX.lane(); break;
    case "lanesDone": SFX.mission(); toast(`LANES COMPLETE · ×${e.mult}`, 1600); break;
    case "spin": SFX.spin(); break;
    case "ramp": SFX.ramp(); toast(e.def.ramp.label, 900); break;
    case "scoop": SFX.scoop(); break;
    case "lock": SFX.lock(); toast(`SLEIGH LOCK ${d.n}/3`, 1600); break;
    case "multiball": SFX.multiball(); toast("SLEIGH RIDE MULTIBALL!", 2400); break;
    case "multiballEnd": toast("MULTIBALL OVER", 1200); break;
    case "eject": SFX.eject(); break;
    case "launch": SFX.launch(); break;
    case "drain": SFX.drain(); break;
    case "save": SFX.save(); toast("BALL SAVED", 1400); break;
    case "kickback": SFX.save(); toast("KICKBACK!", 1000); break;
    case "tilt": SFX.tilt(); toast("TILT!", 1800); break;
    case "nudge": vib(20); break;
    case "mission": SFX.mission(); toast(`${d.name.toUpperCase()} +${fmt(d.reward)}`, 2200); break;
    case "bonus": SFX.bonus(); toast(d.bonus ? `BONUS ${fmt(d.bonus)}  (${d.presents} × 500 × ${d.mult})` : "TILT · NO BONUS", 2400); break;
    case "serve": G.camY = H - Hv; break;
    case "popup": G.popups.push({ x: d.x, y: d.y, v: d.v, t: 0 }); break;
    case "over": gameOver(d.score); break;
  }
}
function burst(b, n, col) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, s = 20 + Math.random() * 50;
    G.parts.push({ x: b.x, y: b.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.3, col: col || G.def.theme.glow });
  }
}

function updateHud() {
  const e = G.eng;
  $("score").textContent = fmt(e.score);
  $("ballN").textContent = `${Math.min(3, e.ballNo)}/3`;
  $("mult").textContent = "×" + e.mult;
  const m = e.mission;
  $("mission").textContent = e.multiball ? "SLEIGH RIDE MULTIBALL · SCORES DOUBLED" : e.locked ? `SLEIGH LOCKS ${e.locked}/3 · ${m.name}  ${m.count}/${m.goal}` : `MISSION · ${m.name}  ${m.count}/${m.goal}`;
}

// ---------- input ----------
function pressSide(side, id) {
  G.held.set(id, side); G.eng.setFlipper(side, true);
}
function releaseSide(id) {
  const side = G.held.get(id); G.held.delete(id);
  if (side && ![...G.held.values()].includes(side)) G.eng.setFlipper(side, false);
}
function pointerDown(e) {
  audio();
  const t = e.target;
  if (t.closest && t.closest("#nudge")) { e.preventDefault(); G.eng.nudge(Math.random() < 0.5 ? -1 : 1); return; }
  if (t.closest && t.closest("[data-ui]")) return;
  e.preventDefault();
  if (G.paused || G.eng.state === "over") return;
  if (G.eng.state === "ready") { G.held.set(e.pointerId, "P"); if (!G.pulling) { G.pulling = true; G.pull = 0; $("meter").classList.add("show"); } return; }
  pressSide(e.clientX < window.innerWidth / 2 ? "L" : "R", e.pointerId);
}
function pointerUp(e) {
  if (G.held.get(e.pointerId) === "P") {
    G.held.delete(e.pointerId);
    if (G.pulling) {
      G.pulling = false; $("meter").classList.remove("show"); $("meterFill").style.width = "0%";
      const p = Math.min(1, G.pull / 0.9);
      if (G.eng.state === "ready") { if (p < 0.12) toast("HOLD LONGER, THEN RELEASE", 1400); G.eng.launch(p); }
    }
    return;
  }
  releaseSide(e.pointerId);
}
const KEYS = { ArrowLeft: "L", KeyZ: "L", KeyA: "L", ArrowRight: "R", Slash: "R", KeyL: "R", KeyD: "R" };

function onKeyDown(e) {
  if (!G.active) {
    if (sel !== "3d" && (e.code === "Space" || e.code === "Enter") && $("playBtn") && $("overlay").classList.contains("show")) {
      e.preventDefault(); e.stopImmediatePropagation(); audio(); start(sel);
    }
    return;
  }
  e.stopImmediatePropagation();
  if (e.repeat) return;
  audio();
  if (e.code === "Escape" || e.code === "KeyP") { setPaused(!G.paused); return; }
  if (e.code === "KeyQ" && (G.paused || G.eng.state === "over")) { goHome(); return; }
  if (G.paused) return;
  if (G.eng.state === "over") { if (e.code === "Space" || e.code === "Enter") start(G.def.id); return; }
  if (KEYS[e.code]) { e.preventDefault(); pressSide(KEYS[e.code], "k" + e.code); return; }
  if (e.code === "Space" || e.code === "ArrowDown") {
    e.preventDefault();
    if (G.eng.state === "ready" && !G.pulling) { G.pulling = true; G.pull = 0; G.held.set("kSpace", "P"); $("meter").classList.add("show"); }
    return;
  }
  if (e.code === "ArrowUp" || e.code === "KeyN") G.eng.nudge(Math.random() < 0.5 ? -1 : 1);
}
function onKeyUp(e) {
  if (!G.active) return;
  e.stopImmediatePropagation();
  if (KEYS[e.code]) releaseSide("k" + e.code);
  if ((e.code === "Space" || e.code === "ArrowDown") && G.pulling) pointerUp({ pointerId: "kSpace" });
}

// ---------- render ----------
function flipFrame(f, set) {
  const k = Math.max(0, Math.min(1, (f.angle - f.rest) / (f.up - f.rest)));
  return (f.side === "L" ? set.L : set.R)[Math.round(k * (set.n - 1))];
}

function draw(dt) {
  const e = G.eng, d = G.def, th = d.theme, A = G.art;
  // camera
  let target = H - Hv;
  const play = e.balls.filter(b => b.state !== "scoop");
  if (e.state === "play" && play.length) {
    const lowest = play.reduce((a, b) => (b.ry > a.ry ? b : a));
    const vy = lowest.body && lowest.state === "play" ? lowest.body.getLinearVelocity().y * PPM * 0.12 : 0;
    target = Math.max(0, Math.min(H - Hv, lowest.ry + vy - Hv * 0.62));
  }
  G.camY += (target - G.camY) * Math.min(1, dt * 5);
  const cy = Math.round(G.camY);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(A.bg, 0, cy, W, Hv, 0, 0, W, Hv);
  ctx.setTransform(1, 0, 0, 1, 0, -cy);
  const t = G.t, p = pix;

  // lane lights
  d.lanes.forEach((l, i) => { if (e.lit[i]) { p.disc(l.x, l.y, 3, th.glow); p.disc(l.x, l.y, 1.4, "#fff"); } else if (Math.floor(t * 2) % 2 === i % 2 && e.state === "ready") p.disc(l.x, l.y, 2, "#3a4660"); });
  // targets
  e.targets.forEach((tg, i) => {
    const L = d.targets.letters[i], x = tg.x, y = tg.y;
    if (tg.down) { p.rect(x + 1, y + 3, tg.w - 2, tg.h - 6, "#1a1210"); return; }
    p.rect(x, y, tg.w, tg.h, tg.pulse > 0.2 ? "#fff" : th.gold); p.rect(x, y, tg.w, 1, "#fff6c8"); p.rect(x, y + tg.h - 1, tg.w, 1, "#8a6a1f");
    p.text(L, x + Math.floor(tg.w / 2) - 1, y + Math.floor(tg.h / 2) - 2, "#2a1408", 1);
  });
  // spinner
  { const s = d.spinner, ph = Math.abs(Math.sin(e.spinAngle)), w = Math.max(1, Math.round(s.w * ph));
    p.rect(s.x - s.w / 2, s.y - 1, s.w, 3, "rgba(0,0,0,.4)");
    p.rect(s.x - w / 2, s.y - 1, w, 3, th.gold); p.rect(s.x - w / 2, s.y - 1, w, 1, "#fff6c8"); }
  // lock / kickback lights
  d.scoops.forEach((sc, i) => { if (sc.sleigh) for (let k = 0; k < 3; k++) p.disc(sc.x - 8 + k * 8, sc.y - sc.r - 6, 2, k < e.locked ? th.glow : "#2a3042"); });
  if (e.kickback) { const on = Math.floor(t * 4) % 2; p.tri([d.kickback.x, d.kickback.y - 12], [d.kickback.x - 4, d.kickback.y - 4], [d.kickback.x + 4, d.kickback.y - 4], on ? "#ff6a4a" : "#a33"); }
  // slings
  e.slings.forEach(s => { if (s.pulse > 0.3) p.line(s.a[0], s.a[1], s.a[0] + s.n[0] * -1, s.a[1], "#fff", 2); });
  // bumpers (+ Rudolph's nose glow)
  d.bumpers.forEach((b, i) => {
    const fr = A.bumpers[i][e.bumperPulse[i] > 0.25 ? 1 : 0], c = fr.width / 2;
    if (b.rudolph) { const g = 0.5 + 0.5 * Math.sin(t * 5); ctx.globalAlpha = 0.18 + 0.2 * g + e.bumperPulse[i] * 0.4; p.disc(b.x, b.y, b.r + 6, "#ff3b3b"); ctx.globalAlpha = 1; }
    ctx.drawImage(fr, Math.round(b.x - c), Math.round(b.y - c));
  });
  // Santa waves
  { const ax = d.flip ? 222 - 160 : 160; p.rect(ax, 256 + Math.round(Math.sin(t * 7) * 2), 3, 3, "#fff"); p.rect(ax - (d.flip ? -1 : 1), 259 + Math.round(Math.sin(t * 7) * 1), 2, 3, "#d52b2b"); }
  // plunger
  { const pull = G.pulling ? Math.min(1, G.pull / 0.9) : 0, py = 849 + 4 + Math.round(pull * 12) - 2 + 0;
    p.rect(217, py, 12, 3, "#c9ced6"); p.rect(217, py, 12, 1, "#fff"); for (let y = py + 3; y < 876; y += 3) p.rect(219 + ((y / 3) & 1) * 4, y, 3, 1, "#8d939e"); }
  // flippers
  for (const f of e.flippers) { const set = f.upper ? A.flU : A.fl; ctx.drawImage(flipFrame(f, set), Math.round(f.x - set.c), Math.round(f.y - set.c)); }
  // balls
  for (const b of e.balls) {
    if (b.state === "scoop") continue;
    const lift = b.state === "ramp" ? 4 : 0;
    ctx.drawImage(A.shadow, Math.round(b.rx - 5 + 2), Math.round(b.ry - 3 + 4 + lift * 0.4));
    if (b.state !== "ramp") ctx.drawImage(A.ball, Math.round(b.rx - 5), Math.round(b.ry - 5 - lift));
  }
  // ramp tube above ball layer, then riding balls peek through
  ctx.drawImage(A.ramp, 0, 0);
  for (const b of e.balls) if (b.state === "ramp") { ctx.globalAlpha = 0.9; ctx.drawImage(A.ball, Math.round(b.rx - 5), Math.round(b.ry - 7)); ctx.globalAlpha = 1; }
  // particles + popups
  for (const q of G.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; if (q.life > 0) p.rect(q.x, q.y, 2, 2, q.col); }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const q of G.popups) { q.t += dt; const a = Math.max(0, 1 - q.t / 1.1); ctx.globalAlpha = a; p.text(fmt(q.v), Math.round(q.x), Math.round(q.y - q.t * 14), "#000", 1, "c"); p.text(fmt(q.v), Math.round(q.x) - 1, Math.round(q.y - q.t * 14) - 1, "#fff6c8", 1, "c"); ctx.globalAlpha = 1; }
  G.popups = G.popups.filter(q => q.t < 1.1);
  // screen-space: tap hints
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const hy = Hv - 12;
  const anyL = e.flippers[0].pressed, anyR = e.flippers[1].pressed;
  ctx.globalAlpha = anyL ? 0.7 : 0.28; p.tri([8, hy], [22, hy - 6], [22, hy + 6], th.gold);
  ctx.globalAlpha = anyR ? 0.7 : 0.28; p.tri([W - 8, hy], [W - 22, hy - 6], [W - 22, hy + 6], th.gold);
  ctx.globalAlpha = 1;
  if (e.state === "bonus") { p.rect(0, Hv / 2 - 14, W, 28, "rgba(0,0,0,.6)"); p.text("BALL BONUS", W / 2, Hv / 2 - 9, th.gold, 2, "c"); }
  if (e.state === "ready" && !G.paused && Math.floor(t * 2) % 2) p.text("PULL AND RELEASE", W / 2, Hv - 28, "#fff", 1, "c");
}

function loop(now) {
  if (!G.active) return;
  const dt = Math.min(0.05, (now - G.last) / 1000); G.last = now; G.t += dt;
  if (!G.paused) {
    if (G.pulling) { G.pull += dt; $("meterFill").style.width = Math.min(100, (G.pull / 0.9) * 100) + "%"; }
    G.eng.update(dt);
  }
  updateHud();
  draw(G.paused ? 0 : dt);
  G.raf = requestAnimationFrame(loop);
}

// ---------- title card table picker ----------
function buildPicker() {
  const c = $("card"); if (!c || !$("playBtn") || $("tblPick")) return;
  ensureCanvas();
  const rows = [{ id: "3d", n: "Santa's Workshop", s: "Full 3D table · camera views", tag: "3D" },
    ...TABLES.map(t => ({ id: t.id, n: t.name, s: t.blurb, tag: "RETRO 2D" }))];
  const div = document.createElement("div"); div.id = "tblPick";
  div.innerHTML = `<div class="tph">CHOOSE YOUR TABLE</div>` + rows.map(r =>
    `<button class="tp${r.id === sel ? " on" : ""}" data-t="${r.id}"><span>${r.n}<small>${r.s}</small></span><span class="tg">${r.tag}</span></button>`).join("");
  c.insertBefore(div, $("lbBox") || $("playBtn"));
  div.addEventListener("click", ev => {
    const b = ev.target.closest(".tp"); if (!b) return;
    sel = b.dataset.t; try { localStorage.setItem(SEL_KEY, sel); } catch (e) {}
    div.querySelectorAll(".tp").forEach(x => x.classList.toggle("on", x === b));
  });
}

function init() {
  const card = $("card"), app = $("app");
  new MutationObserver(buildPicker).observe(card, { childList: true });
  buildPicker();
  // Play button: intercept in the capture phase when a 2D table is chosen
  card.addEventListener("click", ev => {
    if (ev.target.closest && ev.target.closest("#playBtn") && sel !== "3d") { ev.stopImmediatePropagation(); ev.preventDefault(); audio(); start(sel); }
  }, true);
  app.addEventListener("pointerdown", ev => { if (G.active) { if (ev.target.closest && ev.target.closest("[data-ui]") && !ev.target.closest("#nudge")) return; ev.stopImmediatePropagation(); pointerDown(ev); } }, true);
  const up = ev => { if (G.active) { ev.stopImmediatePropagation(); pointerUp(ev); } };
  app.addEventListener("pointerup", up, true); app.addEventListener("pointercancel", up, true);
  $("pause").addEventListener("click", ev => { if (G.active) { ev.stopImmediatePropagation(); setPaused(!G.paused); } }, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", () => { if (G.active) releaseAll(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && G.active && !G.paused) setPaused(true); });
  window.addEventListener("resize", () => { if (G.active) layout(); });
  window.JF2D = { start, get state() { return G; } };
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
