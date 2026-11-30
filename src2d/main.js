// Jingle Flip 2D sprite tables: UI glue, rendering, input and sound.
import { Engine, PPM } from "./engine.js";
import { TABLES, W, H, K, YF, UPPER_L, FLIPPERS, LANE_FLOOR } from "./tables.js";
import { Pix } from "./pix.js";
import { buildBackground, paintRamp, ballSprite, shadowSprite, bumperSprites, flipperSprites, TEAM, SLEIGH } from "./art.js";

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString("en-US");
const SEL_KEY = "jingleflip_table";
const TABLE_IDS = ["3d", ...TABLES.map(t => t.id)];

// ---------- sound ----------
let actx = null, master = null, muted = false;
try { muted = localStorage.getItem("jingleflip_mute") === "1"; } catch (e) {}
function audio() {
  try {
    if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); master = actx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(actx.destination); }
    if (actx.state === "suspended") actx.resume();
  } catch (e) {}
  return actx;
}
function setMuted(m) {
  muted = m; try { localStorage.setItem("jingleflip_mute", m ? "1" : "0"); } catch (e) {}
  if (master) master.gain.value = m ? 0 : 1;
  const b = document.getElementById("muteBtn"); if (b) b.textContent = m ? "🔇" : "🔊";
}
function tone(f0, f1, dur, type = "square", vol = 0.06, delay = 0) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.08) {
  const a = audio(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(master); s.start();
}
function hiss(dur, vol, freq, delay = 0) { // band-limited noise burst
  const a = audio(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 1.2; g.gain.value = vol; s.buffer = buf;
  s.connect(f); f.connect(g); g.connect(master); s.start(a.currentTime + delay);
}
const BELLS = [784, 659, 523, 392];
let tid = "workshop", lastHit = 0;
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
  // ---- new: per-table flavour and missing events ----
  thud: sp => { const v = Math.min(1, sp / 40); tone(240 + v * 160, 90, 0.05, "sine", 0.03 + v * 0.07); if (v > 0.5) hiss(0.04, 0.03 * v, 2500); },
  clack: sp => { const v = Math.min(1, sp / 40); tone(900, 500, 0.03, "square", 0.02 + v * 0.04); },
  bankUp: () => { if (tid === "gingerbread") { hiss(0.1, 0.07, 1800); tone(700, 900, 0.08, "triangle", 0.05, 0.05); } else if (tid === "express") { tone(180, 180, 0.05, "square", 0.05); tone(180, 180, 0.05, "square", 0.05, 0.09); } else { tone(300, 450, 0.06, "square", 0.05); tone(450, 600, 0.06, "square", 0.05, 0.07); } },
  nudge: () => { tone(70, 45, 0.18, "sine", 0.12); hiss(0.12, 0.05, 300); },
  multiballEnd: () => [784, 659, 523].forEach((f, i) => tone(f, f * 0.98, 0.16, "triangle", 0.06, i * 0.1)),
  over: () => [784, 659, 523, 392, 330, 262].forEach((f, i) => tone(f, f, 0.28, "triangle", 0.07, i * 0.16)),
  start: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.12, "triangle", 0.06, i * 0.07)),
  // table-themed accents layered on ramps, saucers, spinners and big hits
  theme(kind) {
    if (tid === "express") {
      if (kind === "ramp" || kind === "scoop") { tone(440, 440, 0.45, "sawtooth", 0.035); tone(554, 554, 0.45, "sawtooth", 0.03); }   // train whistle
      else if (kind === "spin") { hiss(0.05, 0.04, 900); }                                                                          // chuff
      else if (kind === "bumper") { tone(1200, 1200, 0.06, "triangle", 0.03); }                                                      // bell clang
    } else if (tid === "gingerbread") {
      if (kind === "ramp" || kind === "scoop") { hiss(0.12, 0.08, 2200); tone(1318, 1318, 0.18, "triangle", 0.04, 0.05); }         // crunch + sugar chime
      else if (kind === "spin") { tone(1760, 1760, 0.03, "triangle", 0.025); }
      else if (kind === "bumper") { hiss(0.05, 0.05, 3000); }                                                                        // candy crack
    } else {
      if (kind === "ramp" || kind === "scoop") { tone(900, 900, 0.1, "square", 0.03); tone(1200, 1200, 0.1, "square", 0.025, 0.09); } // tool-bench clink
      else if (kind === "spin") { tone(2000, 1800, 0.02, "square", 0.02); }                                                          // ratchet
      else if (kind === "bumper") { tone(1400, 1400, 0.05, "square", 0.03); }                                                        // hammer tap
    }
  },
};
const vib = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };

// ---------- state ----------
const G = { active: false, def: null, eng: null, art: null, paused: false, held: new Map(), pulling: false, pull: 0, popups: [], parts: [], t: 0, last: 0, raf: 0, toastT: 0, doneShown: false,
  cam: { x: 0, y: 0, z: 1 }, punch: 0, sw: 360, sh: 640, dpr: 1, z0: 1, snow: [] };
let sel = "3d";
try { const v = localStorage.getItem(SEL_KEY); if (TABLE_IDS.includes(v)) sel = v; } catch (e) {}

let artCache = {};
function getArt(id) {
  if (artCache[id]) return artCache[id];
  artCache = {}; // keep only one table's hi-res art in memory
  const def = TABLES.find(t => t.id === id);
  return (artCache[id] = {
    bg: buildBackground(def), ramp: paintRamp(def), ball: ballSprite(), shadow: shadowSprite(),
    bumpers: bumperSprites(def), fl: flipperSprites(def, FLIPPERS[0]), flU: flipperSprites(def, UPPER_L),
  });
}

// ---------- DOM ----------
let canvas, ctx, pix;
function ensureCanvas() {
  if (canvas) return;
  canvas = document.createElement("canvas"); canvas.id = "pb2d"; canvas.setAttribute("aria-label", "2D pinball table");
  canvas.style.cssText = "position:absolute;top:0;left:0;display:none;touch-action:none;";
  $("stage").insertBefore(canvas, $("gl").nextSibling);
  ctx = canvas.getContext("2d"); pix = new Pix(ctx, K);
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
  const mb = document.createElement("button"); mb.id = "muteBtn"; mb.setAttribute("aria-label", "Mute sound");
  mb.style.cssText = "position:absolute;top:8px;right:8px;z-index:5;width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;font-size:16px;display:none;cursor:pointer";
  mb.textContent = muted ? "🔇" : "🔊";
  mb.addEventListener("pointerdown", ev => { ev.stopPropagation(); ev.preventDefault(); setMuted(!muted); });
  $("stage").appendChild(mb);
  const st2 = document.createElement("style"); st2.textContent = ".mode2d #muteBtn{display:block!important}"; document.head.appendChild(st2);
}

function layout() {
  if (!canvas) return;
  const st = $("stage"), sw = Math.max(1, st.clientWidth), sh = Math.max(1, st.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, 2);
  G.sw = sw; G.sh = sh; G.dpr = dpr;
  G.z0 = Math.min(sw / W, sh / 360);       // css px per logical unit at zoom 1
  canvas.width = Math.round(sw * dpr); canvas.height = Math.round(sh * dpr);
  canvas.style.width = sw + "px"; canvas.style.height = sh + "px";
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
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
  G.def = def; G.art = getArt(def.id); tid = def.id;
  const first = !G.eng || G.eng.def !== def;
  if (first) { G.eng = new Engine(def, onEvent); } else G.eng.reset();
  G.active = true; G.paused = false; G.popups = []; G.parts = []; G.held.clear(); G.pulling = false; G.doneShown = false;
  window.__jf2dActive = true;
  $("app").classList.add("mode2d");
  hideCard(); layout();
  snapCam(); G.last = performance.now();
  if (!G.snow.length) for (let i = 0; i < 140; i++) G.snow.push({ x: Math.random() * W, y: Math.random() * H, s: 0.5 + Math.random(), d: Math.random() * 6.28 });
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
    case "bumper": SFX.bumper(); SFX.theme("bumper"); vib(8); burst(e.def.bumpers[d.i], 6); break;
    case "rudolph": SFX.rudolph(); vib(14); G.punch = 0.18; burst(e.def.bumpers[d.i], 12, "#ff5a5a"); toast("RUDOLPH!", 700); break;
    case "sling": SFX.sling(); vib(6); break;
    case "flip": SFX.flip(); break;
    case "target": SFX.target(); vib(8); break;
    case "bank": SFX.mission(); toast(`${d.letters.split("").join("-")}! MULTIPLIER ×${e.mult}`, 1800); break;
    case "lane": SFX.lane(); break;
    case "lanesDone": SFX.mission(); toast(`LANES COMPLETE · ×${e.mult}`, 1600); break;
    case "spin": SFX.spin(); SFX.theme("spin"); break;
    case "ramp": SFX.ramp(); SFX.theme("ramp"); G.punch = 0.25; toast(e.def.ramps[d.i].label, 900); break;
    case "scoop": SFX.scoop(); SFX.theme("scoop"); G.punch = 0.2; break;
    case "mystery": SFX.mission(); G.punch = 0.3; toast("MYSTERY · " + d.text, 2000); break;
    case "mover": SFX.target(); vib(10); G.punch = 0.12; break;
    case "star": SFX.lane(); break;
    case "starsDone": SFX.mission(); G.punch = 0.3; toast("STAR CHAIN COMPLETE! 20,000", 1800); break;
    case "inlane": SFX.lane(); break;
    case "inlanesDone": SFX.mission(); toast(`INLANES · MULTIPLIER ×${e.mult}`, 1500); break;
    case "standup": SFX.mission(); G.punch = 0.2; toast(`${d.letters.split("").join("-")}! KICKBACKS LIT`, 1800); break;
    case "lock": SFX.lock(); toast(`SLEIGH LOCK ${d.n}/3`, 1600); break;
    case "multiball": SFX.multiball(); G.punch = 0.4; toast("SLEIGH RIDE MULTIBALL!", 2400); break;
    case "multiballEnd": SFX.multiballEnd(); toast("MULTIBALL OVER", 1200); break;
    case "eject": SFX.eject(); break;
    case "launch": SFX.launch(); break;
    case "drain": SFX.drain(); break;
    case "save": SFX.save(); toast("BALL SAVED", 1400); break;
    case "kickback": SFX.save(); G.punch = 0.2; toast("KICKBACK!", 1000); break;
    case "tilt": SFX.tilt(); toast("TILT!", 1800); break;
    case "nudge": SFX.nudge(); vib(20); break;
    case "mission": SFX.mission(); toast(`${d.name.toUpperCase()} +${fmt(d.reward)}`, 2200); break;
    case "bonus": SFX.bonus(); toast(d.bonus ? `BONUS ${fmt(d.bonus)}  (${d.presents} × 500 × ${d.mult})` : "TILT · NO BONUS", 2400); break;
    case "serve": snapCam(); if (d.ballNo === 1) SFX.start(); break;
    case "bankUp": SFX.bankUp(); break;
    case "hit": { const now = performance.now(); if (now - lastHit > 70) { lastHit = now; (d.kind === "flipper" ? SFX.clack : SFX.thud)(d.sp); } break; }
    case "popup": G.popups.push({ x: d.x, y: d.y, v: d.v, t: 0 }); break;
    case "over": SFX.over(); gameOver(d.score); break;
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
  if (e.code === "KeyM") { setMuted(!muted); return; }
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
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function flipFrame(f, set) {
  const k = clamp((f.angle - f.rest) / (f.up - f.rest), 0, 1);
  return (f.side === "L" ? set.L : set.R)[Math.round(k * (set.n - 1))];
}
function viewW() { return G.sw / (G.z0 * G.cam.z); }
function viewH() { return G.sh / (G.z0 * G.cam.z); }
function camTarget() {
  const e = G.eng, play = e.balls.filter(b => b.state !== "scoop");
  let z = 1, fx = W / 2, fy = H;
  if (e.state === "play" && play.length) {
    const lead = play.reduce((a, b) => (b.ry > a.ry ? b : a));
    let vy = 0, sp = 0;
    if (lead.state === "play") { const v = lead.body.getLinearVelocity(); vy = v.y * 16; sp = Math.hypot(v.x, v.y); }
    fx = lead.rx; fy = lead.ry + clamp(vy * 0.12, -70, 40);
    z = 1 + 0.55 * clamp((40 - sp) / 30, 0, 1);
    if (lead.ry > YF - 220) z = Math.max(z, 1.4);
    if (lead.state === "ramp") z = 1.25;
    if (play.length > 1) { const top = play.reduce((a, b) => (b.ry < a.ry ? b : a)); fy = (top.ry + lead.ry) / 2; fx = (top.rx + lead.rx) / 2; z = Math.min(z, 1.05); }
  } else if (e.state === "bonus") { fy = YF - 60; z = 1.2; fx = W / 2; }
  return { z, fx, fy };
}
function placeCam(c, z, fx, fy) {
  c.z = z; const vw = viewW(), vh = viewH();
  c.x = vw >= W ? (W - vw) / 2 : clamp(fx - vw / 2, 0, W - vw);
  c.y = vh >= H ? (H - vh) / 2 : clamp(fy - vh / 2, 0, H - vh);
}
function snapCam() {
  if (!G.eng) return;
  const c = G.cam; c.z = 1; placeCam(c, 1, W / 2, H);
}

function drawStar(p, x, y, col) { p.rect(x - 0.5, y - 3, 1, 6, col); p.rect(x - 3, y - 0.5, 6, 1, col); p.rect(x - 1.5, y - 1.5, 3, 3, col); }

function drawMover(p, m, th, t) {
  const x = m.x, y = m.y, f = m.pulse > 0.3;
  p.disc(x, y + 6, 7, "rgba(0,0,0,.35)");
  if (m.kind === "soldier") {
    p.rect(x - 4, y - 3, 9, 11, f ? "#fff" : "#d52b2b"); p.rect(x - 4, y + 3, 9, 1, "#e8b84a");
    p.rect(x - 3, y - 8, 7, 5, "#f2c19a"); p.rect(x - 4, y - 14, 9, 6, "#222"); p.rect(x - 4, y - 9, 9, 1, "#e8b84a");
    p.px(x - 2, y - 6, "#111"); p.px(x + 1, y - 6, "#111");
    const sw = Math.round(Math.sin(t * 9) * 1.4);
    p.rect(x - 7, y - 2 + sw, 3, 6, "#d52b2b"); p.rect(x + 5, y - 2 - sw, 3, 6, "#d52b2b");
    p.rect(x - 3, y + 8, 3, 3, "#2a3a6a"); p.rect(x + 1, y + 8, 3, 3, "#2a3a6a");
  } else if (m.kind === "train") {
    p.rect(x - 8, y - 5, 17, 10, f ? "#fff" : "#b02a2a"); p.rect(x - 8, y - 5, 17, 2, "#e24a4a");
    p.rect(x - 6, y - 10, 6, 6, "#262c3f"); p.rect(x + 2, y - 8, 6, 4, "#ffd24a");
    p.disc(x - 5, y + 6, 3, "#101520"); p.disc(x + 5, y + 6, 3, "#101520"); p.disc(x - 5, y + 6, 1.2, "#b9c3d6"); p.disc(x + 5, y + 6, 1.2, "#b9c3d6");
    p.disc(x - 4, y - 14 - Math.sin(t * 5) * 2, 2.5, "rgba(255,255,255,.6)");
  } else {
    const b = f ? "#fff" : "#c47a3a";
    p.disc(x, y - 6, 3.4, b); p.rect(x - 6, y - 3, 13, 3, b); p.rect(x - 3.5, y, 8, 6, b);
    const lg = Math.round(Math.sin(t * 10) * 1.5);
    p.rect(x - 4, y + 6, 3, 4 + lg, b); p.rect(x + 1, y + 6, 3, 4 - lg, b);
    p.px(x - 1, y - 7, "#fff"); p.px(x + 1, y - 7, "#fff"); p.line(x - 1, y - 4.2, x + 1, y - 4.2, "#ff4d6d", 0.7); p.px(x, y + 1, "#ff4d6d"); p.px(x, y + 3, "#ff4d6d");
  }
}

function draw(dt) {
  const e = G.eng, d = G.def, th = d.theme, A = G.art, p = pix, c = G.cam, t = G.t;
  // camera
  const tg = camTarget(), kz = 1 - Math.exp(-dt * 2.2), kp = 1 - Math.exp(-dt * 4.5);
  G.punch = Math.max(0, G.punch - dt * 0.8);
  const nz = c.z + (tg.z + G.punch - c.z) * kz;
  c.z = nz;
  const vw = viewW(), vh = viewH();
  const ty = vh >= H ? (H - vh) / 2 : clamp(tg.fy - vh / 2, 0, H - vh), tx = vw >= W ? (W - vw) / 2 : clamp(tg.fx - vw / 2, 0, W - vw);
  c.x += (tx - c.x) * kp; c.y += (ty - c.y) * kp;
  const zc = G.z0 * c.z * G.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#05060a"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(zc / K, 0, 0, zc / K, -c.x * zc, -c.y * zc);
  ctx.drawImage(A.bg, 0, 0);

  // bulbs chasing round the arch + top-lane lights
  for (let i = 0; i < 17; i++) {
    const a = Math.PI + 0.12 + (i / 16) * (Math.PI - 0.24), bx = 115 + 99 * Math.cos(a), by = 140 + 99 * Math.sin(a);
    const on = ((t * 5 - i * 0.5) % 4 + 4) % 4 < 1.4, col = ["#ff4a4a", "#ffd24a", "#5bd678", "#5aa8ff"][i % 4];
    p.disc(bx, by, 2.4, "#0d1018"); if (on) { ctx.globalAlpha = 0.35; p.disc(bx, by, 4.4, col); ctx.globalAlpha = 1; p.disc(bx, by, 2.1, col); p.px(bx - 1, by - 1, "#fff"); } else p.disc(bx, by, 1.6, shadeBulb(col));
  }
  d.lanes.forEach((l, i) => {
    if (e.lit[i]) { ctx.globalAlpha = 0.4; p.disc(l.x, l.y, 6, th.glow); ctx.globalAlpha = 1; p.disc(l.x, l.y, 3.6, th.glow); p.disc(l.x, l.y, 1.8, "#fff"); }
    else if (Math.floor(t * 2) % 2 === i % 2 && e.state === "ready") p.disc(l.x, l.y, 2.6, "#3a4660");
  });
  // star + inlane rollovers
  d.stars.forEach((s, i) => { if (e.starLit[i]) { ctx.globalAlpha = 0.4; p.disc(s.x, s.y, 6, th.glow); ctx.globalAlpha = 1; drawStar(p, s.x, s.y, "#fff6c8"); } else if ((Math.floor(t * 3) + i) % 7 === 0) drawStar(p, s.x, s.y, "#5a6a8a"); });
  d.inlanes.forEach((l, i) => { if (e.inlit[i]) { ctx.globalAlpha = 0.4; p.disc(l.x, l.y, 6, th.glow); ctx.globalAlpha = 1; p.disc(l.x, l.y, 3.4, th.glow); p.disc(l.x, l.y, 1.5, "#fff"); } });
  // targets
  e.targets.forEach(tg2 => {
    const x = tg2.x, y = tg2.y;
    if (tg2.down) { p.rect(x + 1, y + 3, tg2.w - 2, tg2.h - 6, "#1a1210"); return; }
    const base = tg2.drop ? th.gold : (tg2.lit ? "#fff6c8" : "#5fb0ff");
    p.rect(x, y, tg2.w, tg2.h, tg2.pulse > 0.2 ? "#fff" : base); p.rect(x, y, tg2.w, 1.2, "rgba(255,255,255,.7)"); p.rect(x, y + tg2.h - 1.2, tg2.w, 1.2, "rgba(0,0,0,.35)");
    p.text(tg2.letter, x + tg2.w / 2 - 1.5, y + tg2.h / 2 - 2.5, "#2a1408", 1);
  });
  // spinners
  d.spinners.forEach((s, i) => { const ph = Math.abs(Math.sin(e.spinners[i].ang)), w = Math.max(1, s.w * ph);
    p.rect(s.x - w / 2, s.y - 1.5, w, 3, th.gold); p.rect(s.x - w / 2, s.y - 1.5, w, 1, "#fff6c8"); });
  // moving target
  drawMover(p, e.mover, th, t);
  // saucer glow / sleigh lock lamps
  d.saucers.forEach((sc, i) => {
    if (e.saucerPulse[i] > 0) { ctx.globalAlpha = e.saucerPulse[i] * 0.6; p.disc(sc.x, sc.y, sc.r + 5, th.glow); ctx.globalAlpha = 1; }
    if (sc.kind === "sleigh") for (let k = 0; k < 3; k++) { p.disc(sc.x - 8 + k * 8, sc.y - sc.r - 6, 3, "#0d1018"); p.disc(sc.x - 8 + k * 8, sc.y - sc.r - 6, 2.2, k < e.locked ? th.glow : "#2a3042"); }
  });
  // kickback arrows
  d.kickbacks.forEach(k => { if (e.kick[k.side]) { const on = Math.floor(t * 4) % 2; p.tri([k.x, k.y - 16], [k.x - 5, k.y - 7], [k.x + 5, k.y - 7], on ? "#ff6a4a" : "#a33"); } });
  // slings
  e.slings.forEach(s => { if (s.pulse > 0.3) p.line(s.a[0], s.a[1], s.a[0] - s.n[0] * 1.5, s.a[1] - s.n[1] * 1.5, "#fff", 2.4); });
  // bumpers (+ Rudolph's nose glow)
  d.bumpers.forEach((b, i) => {
    const fr = A.bumpers[i][e.bumperPulse[i] > 0.25 ? 1 : 0];
    if (b.rudolph) { const g = 0.5 + 0.5 * Math.sin(t * 5); ctx.globalAlpha = 0.2 + 0.2 * g + e.bumperPulse[i] * 0.4; p.disc(b.x, b.y, b.r + 7, "#ff3b3b"); ctx.globalAlpha = 1; }
    ctx.drawImage(fr, Math.round(b.x * K - fr.width / 2), Math.round(b.y * K - fr.height / 2));
  });
  // Santa waves
  { const ax = SLEIGH.x + 25, ay = SLEIGH.y - 6 + Math.round(Math.sin(t * 7) * 1.5); p.rect(ax, ay, 3, 3, "#fff"); p.rect(ax - 1, ay + 3, 3, 4, "#d52b2b"); }
  // plunger
  { const pull = G.pulling ? Math.min(1, G.pull / 0.9) : 0, py = LANE_FLOOR + 2 + pull * 14;
    p.rect(205, py, 12, 3.5, "#c9ced6"); p.rect(205, py, 12, 1, "#fff");
    for (let y = py + 3.5, n = 0; y < H - 6; y += 3, n++) p.rect(207 + (n & 1) * 4, y, 4, 1, "#8d939e"); }
  // flippers
  for (const f of e.flippers) { const set = f.upper ? A.flU : A.fl, fr = flipFrame(f, set); ctx.drawImage(fr, Math.round(f.x * K - set.c), Math.round(f.y * K - set.c)); }
  // balls
  for (const b of e.balls) {
    if (b.state === "scoop") continue;
    const lift = b.state === "ramp" ? 4 : 0;
    ctx.drawImage(A.shadow, Math.round((b.rx + 2) * K - A.shadow.width / 2), Math.round((b.ry + 4 + lift * 0.4) * K - A.shadow.height / 2));
    if (b.state !== "ramp") ctx.drawImage(A.ball, Math.round(b.rx * K - A.ball.width / 2), Math.round((b.ry - lift) * K - A.ball.height / 2));
  }
  ctx.drawImage(A.ramp, 0, 0);
  for (const b of e.balls) if (b.state === "ramp") { ctx.globalAlpha = 0.92; ctx.drawImage(A.ball, Math.round(b.rx * K - A.ball.width / 2), Math.round((b.ry - 2) * K - A.ball.height / 2)); ctx.globalAlpha = 1; }
  // snow
  for (const s of G.snow) {
    s.y += dt * (9 + s.s * 8); s.x += Math.sin(t * 0.8 + s.d) * dt * 5; if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
    if (s.y < c.y - 4 || s.y > c.y + vh + 4) continue;
    ctx.globalAlpha = 0.5; p.rect(s.x, s.y, s.s, s.s, "#fff");
  }
  ctx.globalAlpha = 1;
  // particles + popups
  for (const q of G.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; if (q.life > 0) { ctx.globalAlpha = Math.min(1, q.life * 3); p.rect(q.x, q.y, 1.8, 1.8, q.col); } }
  ctx.globalAlpha = 1; G.parts = G.parts.filter(q => q.life > 0);
  for (const q of G.popups) { q.t += dt; ctx.globalAlpha = Math.max(0, 1 - q.t / 1.1); const yy = q.y - q.t * 14;
    p.text(fmt(q.v), q.x + 0.6, yy + 0.6, "#000", 1.4, "c"); p.text(fmt(q.v), q.x, yy, "#fff6c8", 1.4, "c"); }
  ctx.globalAlpha = 1; G.popups = G.popups.filter(q => q.t < 1.1);

  // ---- screen space ----
  ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  const sw = G.sw, sh = G.sh, hy = sh - 26;
  const anyL = e.flippers[0].pressed, anyR = e.flippers[1].pressed;
  const tri = (x, y, dx, col, a) => { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y - 12); ctx.lineTo(x + dx, y + 12); ctx.fill(); };
  tri(10, hy, 22, th.gold, anyL ? 0.7 : 0.25); tri(sw - 10, hy, -22, th.gold, anyR ? 0.7 : 0.25); ctx.globalAlpha = 1;
  ctx.setTransform(G.dpr / K, 0, 0, G.dpr / K, 0, 0);
  if (e.state === "bonus") { p.rect(0, sh / 2 - 22, sw, 44, "rgba(0,0,0,.6)"); p.text("BALL BONUS", sw / 2, sh / 2 - 12, th.gold, 3, "c"); }
  if (e.state === "ready" && !G.paused && Math.floor(t * 2) % 2) p.text("PULL AND RELEASE", sw / 2, sh - 60, "#fff", 2, "c");
}
function shadeBulb(col) { return col === "#ff4a4a" ? "#5a1c1c" : col === "#ffd24a" ? "#5a4a1c" : col === "#5bd678" ? "#1c4a28" : "#1c3358"; }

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
