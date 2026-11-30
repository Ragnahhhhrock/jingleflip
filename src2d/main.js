// Jingle Flip 2D sprite tables: UI glue, rendering, input and sound.
import { Engine, PPM } from "./engine.js";
import { TABLES, W, H, K, YF, UPPER_L, FLIPPERS, LANE_FLOOR } from "./tables.js";
import { Pix, textWidth } from "./pix.js";
import { buildBackground, paintRamp, ballSprite, shadowSprite, bumperSprites, flipperSprites, drawCast, drawMascots, drawBackFx, drawFrontFx, castSpots, TEAM, SLEIGH } from "./art.js";

const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString("en-US");
const SEL_KEY = "jingleflip_table";
const TABLE_IDS = TABLES.map(t => t.id);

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
  if (m !== muted && window.jfTrack) jfTrack("sound_toggle", { muted: m });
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
  // table carousel: soft sleigh-bell tick when a new table snaps to centre
  flipTable: () => { tone(1320, 880, 0.07, "triangle", 0.05); tone(2640, 1760, 0.05, "sine", 0.025, 0.005); noise(0.012, 0.04); },
  // classic electromechanical pop bumper: solenoid thwack + bell ding
  bumper: () => {
    noise(0.035, 0.12); hiss(0.05, 0.09, 2600);
    tone(220, 70, 0.1, "square", 0.1); tone(140, 55, 0.12, "sine", 0.14);
    tone(1500, 1000, 0.16, "triangle", 0.07, 0.01); tone(2250, 1500, 0.12, "sine", 0.035, 0.01);
  },
  rudolph: () => { SFX.bumper(); tone(300, 1200, 0.22, "sawtooth", 0.05); tone(1568, 1568, 0.2, "triangle", 0.05, 0.05); },
  sling: () => { noise(0.07, 0.07); tone(180, 90, 0.07, "square", 0.04); },
  // classic flipper: solenoid thunk + metal clack (side picks a slight pan-free pitch variation)
  flip: () => { const r = 0.92 + Math.random() * 0.16; tone(160 * r, 45, 0.09, "sine", 0.22); tone(90 * r, 40, 0.11, "triangle", 0.14); tone(1900 * r, 700, 0.025, "square", 0.05); hiss(0.05, 0.09, 2600); },
  flipRelease: () => { const r = 0.92 + Math.random() * 0.16; tone(1300 * r, 500, 0.02, "square", 0.03); hiss(0.035, 0.05, 3200); tone(120 * r, 60, 0.05, "sine", 0.07); },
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
  combo: n => [0, 1, 2, 3].forEach(i => tone(660 * Math.pow(1.122, Math.min(8, n) + i * 2), 660 * Math.pow(1.122, Math.min(8, n) + i * 2), 0.07, "triangle", 0.06, i * 0.05)),
  whirl: sp => { tone(500 + sp * 70, 700 + sp * 70, 0.06, "square", 0.04); hiss(0.05, 0.03, 1800); },
  fanfare: () => [523, 659, 784, 1046, 1318, 1046, 1318, 1568].forEach((f, i) => tone(f, f, 0.14, "triangle", 0.07, i * 0.075)),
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
  cam: { x: 0, y: 0, z: 1 }, punch: 0, cheer: 0, bubbles: [], idleT: 0, bumpN: 0, flash: 0, sw: 360, sh: 640, dpr: 1, z0: 1, snow: [] };
let sel = TABLES[0].id;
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
    #card:has(#tblPick){max-width:440px;padding:18px 18px 16px;max-height:100%;overflow-y:auto;overscroll-behavior:contain}
    #card:has(#tblPick) h1{font-size:30px;margin:2px 0 0}
    #card:has(#tblPick)>p,#card:has(#tblPick)>.big,#card:has(#tblPick)>.eyebrow{display:none}
    #tblPick .blurb{min-height:34px;margin:0 22px 8px;text-align:center;font:600 12px/1.35 Nunito,sans-serif;color:#4A3A30}
    #card:has(#tblPick) #playBtn{position:sticky;bottom:0;z-index:3;margin-top:4px}
    #card:has(#tblPick) .hint{margin-top:10px;font-size:11px}
    #tblPick{--sw:min(196px,56vw,max(150px,calc((100svh - 470px)*.55)));margin:4px -18px 0;position:relative;text-align:left}
    #tblPick .tph{font:800 11px Nunito,sans-serif;letter-spacing:.16em;color:var(--red);text-align:center;margin:6px 0 0}
    #tblPick .trk{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:12px calc(50% - var(--sw)/2) 16px;overscroll-behavior-x:contain;touch-action:pan-x pan-y}
    #tblPick .trk::-webkit-scrollbar{display:none}
    #tblPick .sl{flex:0 0 var(--sw);scroll-snap-align:center;scroll-snap-stop:always;position:relative;padding:0;border:3px solid var(--gold);border-radius:22px;overflow:hidden;background:#14271e;color:#fff8ec;text-align:left;cursor:pointer;box-shadow:0 8px 0 rgba(0,0,0,.3);transform:scale(.84);opacity:.55;filter:saturate(.7);transition:transform .28s cubic-bezier(.2,.9,.3,1),opacity .28s,filter .28s}
    #tblPick .sl.on{transform:scale(1);opacity:1;filter:none;border-color:#ffd166;box-shadow:0 8px 0 rgba(0,0,0,.3),0 0 22px rgba(255,209,102,.55)}
    #tblPick .sl .im{display:block;width:100%;aspect-ratio:224/400;background:linear-gradient(#1b3a2c,#0d1c15)}
    #tblPick .sl canvas.im,#tblPick .sl img.im{object-fit:cover;object-position:center top}
    #tblPick .sl .tg{position:absolute;top:9px;left:9px;font:800 10px Nunito,sans-serif;letter-spacing:.1em;padding:4px 9px;border-radius:999px;background:var(--gold);color:var(--deep);box-shadow:0 2px 0 rgba(0,0,0,.3)}
    #tblPick .sl .cap{display:block;padding:8px 12px 10px;background:#0d1c15;border-top:2px solid rgba(255,209,102,.5)}
    #tblPick .sl .cap b{display:none;font:800 14px/1.1 Fraunces,Georgia,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #tblPick .sl .cap small{display:block;margin-top:4px;font:600 11px/1.3 Nunito,sans-serif;opacity:.88}
    #tblPick .sl .cap em{display:block;margin-top:5px;font:800 11px Nunito,sans-serif;font-style:normal;letter-spacing:.1em;color:#ffd166}
    #tblPick .ar{position:absolute;top:calc(50% - 34px);width:38px;height:38px;border-radius:50%;border:2px solid var(--gold);background:rgba(20,39,30,.82);color:#fff8ec;font:800 20px/1 Nunito,sans-serif;cursor:pointer;z-index:2;padding:0 0 3px}
    #tblPick .ar.l{left:10px}#tblPick .ar.r{right:10px}#tblPick .ar[disabled]{opacity:.25;cursor:default}
    #tblPick .dots{display:flex;justify-content:center;gap:7px;margin:0 0 6px}
    #tblPick .dots i{width:8px;height:8px;border-radius:99px;background:#c9b9a6;transition:all .25s}
    #tblPick .dots i.on{width:22px;background:var(--red)}
    @media (hover:none){#tblPick .ar{display:none}}`;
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
  G.active = true; G.paused = false; G.popups = []; G.parts = []; G.bubbles = []; G.idleT = 0; G.bumpN = 0; G.held.clear(); G.pulling = false; G.doneShown = false;
  window.__jf2dActive = true;
  $("app").classList.add("mode2d");
  hideCard(); layout();
  snapCam(); G.last = performance.now();
  if (!G.snow.length) for (let i = 0; i < 140; i++) G.snow.push({ x: Math.random() * W, y: Math.random() * H, s: 0.5 + Math.random(), d: Math.random() * 6.28 });
  $("score").textContent = "0"; $("ballN").textContent = "1/3"; $("mult").textContent = "×1";
  window.JFLB && JFLB.start();
  window.jfTrack && jfTrack("game_start", { table: def.id });
  toast(def.name.toUpperCase(), 1500);
  cancelAnimationFrame(G.raf); G.raf = requestAnimationFrame(loop);
}

function goHome() {
  window.jfTrack && G.def && jfTrack("return_home", { table: G.def.id });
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
  window.jfTrack && jfTrack("game_over", { table: G.def.id, score: Math.round(score), new_high: nh });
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

const TRACKED = { multiball: "multiball_start", mission: "mission_complete", skill: "skill_shot", crossRamp: "cross_ramp", jackpot: "jackpot", whirlJackpot: "jackpot", superBumpers: "super_bumpers", tree: "tree_lit", tilt: "tilt" };

// ---------- cheering crowd: speech bubbles from the table characters ----------
const WORDS = {
  launch: ["GOOD LUCK!", "LET'S GO!", "HERE WE GO!", "GO SANTA!"],
  cheer: ["GO GO GO!", "YOU CAN DO IT!", "KEEP IT UP!", "NICE ONE!", "HO HO HO!", "FLIP IT!"],
  big: ["AMAZING!", "WOOHOO!", "INCREDIBLE!", "YOU ROCK!", "WHAT A SHOT!", "HO HO HO!", "MERRY!"],
  ramp: ["WHEEE!", "NICE SHOT!", "GO GO GO!", "SMOOTH!"],
  pop: ["POP POP!", "BOING!", "BUMP BUMP!", "WOW!"],
  multi: ["MULTIBALL!", "SLEIGH RIDE!", "GO WILD!", "SO MANY!"],
  lock: ["ONE MORE!", "LOCK IT!", "ALMOST!"],
  save: ["PHEW!", "LUCKY!", "WHEW!"],
  drain: ["OH NO!", "NEXT BALL!", "SO CLOSE!", "AWW!", "TRY AGAIN!"],
  tilt: ["EASY NOW!", "GENTLY!"],
  idle: ["DON'T DROP IT!", "KEEP GOING!", "WATCH THE BALL!", "YOU'VE GOT THIS!", "GO SANTA!"],
};
const WORDS_THEME = {
  express: { big: ["ALL ABOARD!", "CHOO CHOO!"], ramp: ["CHOO CHOO!"], cheer: ["TOOT TOOT!"] },
  ginger: { big: ["SO SWEET!", "YUMMY!"], cheer: ["SWEET MOVES!"], pop: ["SPLAT!"] },
  workshop: { big: ["TOY-RIFFIC!"], cheer: ["WORK IT!"], ramp: ["WHIZZ!"] },
};
const BUB_LIFE = 2.1;
function shout(pool, n = 1) {
  if (!G.active || G.paused || G.bubbles.length >= 4) return;
  const list = (WORDS[pool] || []).concat((WORDS_THEME[G.def.theme.kind] || {})[pool] || []);
  if (!list.length) return;
  const c = G.cam, vw = viewW(), vh = viewH(), spots = castSpots();
  const ball = G.eng.balls.find(b => b.state !== "scoop"), bx = ball ? ball.rx : W / 2, by = ball ? ball.ry : H - 100;
  const taken = G.bubbles.map(b => spots[b.i]).filter(Boolean);
  const cand = [];
  spots.forEach((s, i) => {
    if (s.y < c.y + 24 || s.y > c.y + vh - 22 || s.x < c.x + 16 || s.x > c.x + vw - 16) return;       // must be on screen
    if (G.bubbles.some(b => b.i === i)) return;
    if (taken.some(q => Math.abs(q.x - s.x) < 46 && Math.abs(q.y - s.y) < 26)) return;                // keep bubbles from stacking
    cand.push({ i, k: Math.hypot(s.x - bx, (s.y - by) * 0.7) * (0.7 + Math.random() * 0.6) });
  });
  cand.sort((a, b) => a.k - b.k);
  const used = new Set(), picked = [];
  for (const q of cand) {
    if (picked.length >= n) break;
    if (picked.some(o => Math.abs(spots[o].x - spots[q.i].x) < 46 && Math.abs(spots[o].y - spots[q.i].y) < 26)) continue;
    picked.push(q.i);
  }
  picked.forEach((i, j) => {
    let w, tries = 0;
    do { w = list[(Math.random() * list.length) | 0]; } while (used.has(w) && ++tries < 8);
    used.add(w);
    G.bubbles.push({ i, text: w, t: -j * 0.16 });
  });
  if (picked.length) G.idleT = 0;
}
function cheerOn(type, d) {
  const r = Math.random();
  switch (type) {
    case "launch": shout("launch", 1); break;
    case "bumper": if (++G.bumpN % 9 === 0) shout("pop", 1); break;
    case "combo": if (d.n >= 3) shout("big", 1); break;
    case "ramp": if (r < 0.55) shout("ramp", 1); break;
    case "lock": shout("lock", 1); break;
    case "multiball": shout("multi", 3); break;
    case "save": shout("save", 2); break;
    case "kickback": shout("save", 1); break;
    case "drain": if (r < 0.8) shout("drain", 2); break;
    case "tilt": shout("tilt", 1); break;
    case "target": case "mover": case "scoop": if (r < 0.12) shout("cheer", 1); break;
    case "crossRamp": case "skill": case "hotLane": case "whirlJackpot": case "jackpot": case "superBumpers": case "tree":
    case "bank": case "lanesDone": case "starsDone": case "standup": case "mission": shout("big", 3); break;
  }
}
function wrapBubble(txt) {
  if (txt.length <= 11 || txt.indexOf(" ") < 0) return [txt];
  let best = -1;
  for (let i = 0; i < txt.length; i++) if (txt[i] === " " && (best < 0 || Math.abs(i - txt.length / 2) < Math.abs(best - txt.length / 2))) best = i;
  return [txt.slice(0, best), txt.slice(best + 1)];
}
function drawBubbles(p, dt) {
  const spots = castSpots(), S = 1.15;
  for (const b of G.bubbles) {
    b.t += dt;
    const s = spots[b.i];
    if (!s || b.t < 0) continue;
    const a = b.t, fade = Math.min(1, (BUB_LIFE - a) / 0.35), pop = a < 0.18 ? 0.55 + 0.45 * (a / 0.18) + 0.25 * Math.sin((a / 0.18) * Math.PI) : 1;
    const lines = wrapBubble(b.text), tw = Math.max(...lines.map(l => textWidth(l, S)));
    const w = Math.ceil(tw + 7), h = Math.ceil(lines.length * 6 * S + 4 - (S > 1 ? 0 : 0));
    const ax = s.x, ay = s.y - 3 - Math.min(3, a * 4);
    const vx = G.cam.x, vwid = viewW(), bx = clamp(ax - w / 2, Math.max(3, vx + 3), Math.min(W - 3, vx + vwid - 3) - w), by = ay - 4 - h;
    ctx.save(); ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(ax * K, ay * K); ctx.scale(pop, pop); ctx.translate(-ax * K, -ay * K);
    const tx = clamp(ax, bx + 4, bx + w - 4);
    p.rect(bx - 1, by, w + 2, h, "#3a1a10"); p.rect(bx, by - 1, w, h + 2, "#3a1a10");
    p.tri([tx - 3.4, by + h - 0.5], [tx + 3.4, by + h - 0.5], [ax, ay], "#3a1a10");
    p.rect(bx, by + 1, w, h - 2, "#fffaf0"); p.rect(bx + 1, by, w - 2, h, "#fffaf0");
    p.tri([tx - 2.4, by + h - 1], [tx + 2.4, by + h - 1], [ax, ay - 1.4], "#fffaf0");
    lines.forEach((l, j) => p.text(l, bx + w / 2, by + 2.5 + j * 6 * S, "#b3202a", S, "c"));
    ctx.restore();
  }
  G.bubbles = G.bubbles.filter(b => b.t < BUB_LIFE);
}

function onEvent(type, d) {
  const e = G.eng;
  if (type === "bumper" || type === "rudolph") G.flash = Math.max(G.flash, 0.35);
  else if (["sling", "target", "lane", "spin", "scoop", "whirl"].includes(type)) G.flash = Math.max(G.flash, 0.18);
  else if (["ramp", "mission", "bank", "lanesDone", "hotLane", "combo", "mystery", "lock", "save"].includes(type)) G.flash = Math.max(G.flash, 0.6);
  else if (["crossRamp", "skill", "whirlJackpot", "jackpot", "superBumpers", "tree", "multiball"].includes(type)) G.flash = 1;
  if (window.jfTrack && TRACKED[type]) jfTrack(TRACKED[type], { table: G.def.id, mission_name: type === "mission" ? d.name : undefined, jackpot_type: type === "jackpot" || type === "whirlJackpot" ? type : undefined });
  cheerOn(type, d);
  switch (type) {
    case "bumper": SFX.bumper(); SFX.theme("bumper"); vib(8); burst(e.def.bumpers[d.i], e.superT > 0 ? 10 : 6, e.superT > 0 ? "#ffe27a" : undefined); break;
    case "combo": SFX.combo(d.n); G.cheer = Math.max(G.cheer, 0.4); if (d.n >= 3) toast(`COMBO ×${d.n}  +${fmt(d.v)}`, 1100); break;
    case "crossRamp": SFX.fanfare(); G.punch = 0.3; G.cheer = 1; toast(`CROSS RAMP! +${fmt(d.v)}`, 1800); break;
    case "skill": SFX.fanfare(); G.punch = 0.4; G.cheer = 1; vib([20, 30, 40]); toast(`SKILL SHOT! +${fmt(d.v)}`, 2200); break;
    case "hotLane": SFX.mission(); G.punch = 0.25; G.cheer = Math.max(G.cheer, 0.7); toast(`HOT LANE! +${fmt(d.v)}`, 1500); break;
    case "whirl": SFX.whirl(d.spin); vib(8); break;
    case "whirlJackpot": SFX.fanfare(); G.punch = 0.3; G.cheer = 1; toast(`WHIRLIGIG JACKPOT +${fmt(d.v)}`, 1800); break;
    case "jackpot": SFX.fanfare(); G.punch = 0.4; G.cheer = 1; toast(`RUDOLPH JACKPOT +${fmt(d.v)}`, 2000); break;
    case "superBumpers": SFX.multiball(); G.punch = 0.3; G.cheer = 1; toast("SUPER BUMPERS! ×3 FOR 12 s", 2200); break;
    case "tree": SFX.fanfare(); G.punch = 0.35; G.cheer = 1; toast(`TREE LIT! +${fmt(d.v)} · BALL SAVE`, 2200); break;
    case "rudolph": SFX.rudolph(); vib(14); G.punch = 0.18; burst(e.def.bumpers[d.i], 12, "#ff5a5a"); toast("RUDOLPH!", 700); break;
    case "sling": SFX.sling(); vib(6); break;
    case "flip": SFX.flip(); break;
    case "flipRelease": SFX.flipRelease(); break;
    case "target": SFX.target(); vib(8); break;
    case "bank": SFX.mission(); G.cheer = 1; toast(`${d.letters.split("").join("-")}! MULTIPLIER ×${e.mult}`, 1800); break;
    case "lane": SFX.lane(); break;
    case "lanesDone": SFX.mission(); G.cheer = 1; toast(`LANES COMPLETE · ×${e.mult}`, 1600); break;
    case "spin": SFX.spin(); SFX.theme("spin"); break;
    case "ramp": SFX.ramp(); SFX.theme("ramp"); G.punch = d.lit ? 0.35 : 0.25; if (d.lit) G.cheer = Math.max(G.cheer, 0.8); toast(d.lit ? `${e.def.ramps[d.i].label} ×3` : e.def.ramps[d.i].label, 900); break;
    case "scoop": SFX.scoop(); SFX.theme("scoop"); G.punch = 0.2; break;
    case "mystery": SFX.mission(); G.punch = 0.3; toast("MYSTERY · " + d.text, 2000); break;
    case "mover": SFX.target(); vib(10); G.punch = 0.12; break;
    case "star": SFX.lane(); break;
    case "starsDone": SFX.mission(); G.cheer = 1; G.punch = 0.3; toast("STAR CHAIN COMPLETE! 20,000", 1800); break;
    case "inlane": SFX.lane(); break;
    case "inlanesDone": SFX.mission(); toast(`INLANES · MULTIPLIER ×${e.mult}`, 1500); break;
    case "standup": SFX.mission(); G.cheer = 1; G.punch = 0.2; toast(`${d.letters.split("").join("-")}! KICKBACKS LIT`, 1800); break;
    case "lock": SFX.lock(); toast(`SLEIGH LOCK ${d.n}/3`, 1600); break;
    case "multiball": SFX.multiball(); G.cheer = 1; G.punch = 0.4; toast("SLEIGH RIDE MULTIBALL!", 2400); break;
    case "multiballEnd": SFX.multiballEnd(); toast("MULTIBALL OVER", 1200); break;
    case "eject": SFX.eject(); break;
    case "launch": SFX.launch(); break;
    case "drain": SFX.drain(); break;
    case "save": SFX.save(); toast("BALL SAVED", 1400); break;
    case "kickback": SFX.save(); G.punch = 0.2; toast("KICKBACK!", 1000); break;
    case "tilt": SFX.tilt(); toast("TILT!", 1800); break;
    case "nudge": SFX.nudge(); vib(20); break;
    case "mission": SFX.mission(); G.cheer = 1; toast(`${d.name.toUpperCase()} +${fmt(d.reward)}`, 2200); break;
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
    if ((e.code === "Space" || e.code === "Enter") && $("playBtn") && $("overlay").classList.contains("show")) {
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
  G.cheer = Math.max(0, G.cheer - dt * 0.7);
  drawBackFx(p, d, t);
  drawCast(p, d, t, false, G.cheer);
  drawFrontFx(p, d, e, t);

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
    if (e.superT > 0) { ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 12 + i); p.ring(b.x, b.y, b.r + 3.5, "#ffe27a", 1.6); ctx.globalAlpha = 0.2; p.disc(b.x, b.y, b.r + 5, "#ffe27a"); ctx.globalAlpha = 1; }
    ctx.drawImage(fr, Math.round(b.x * K - fr.width / 2), Math.round(b.y * K - fr.height / 2));
  });
  drawLightShow(p, d, e, t);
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
  drawBubbles(p, dt);
  if (e.state === "play" && !G.paused) { G.idleT += dt; if (G.idleT > 6.5) { G.idleT = 0; shout(Math.random() < 0.5 ? "cheer" : "idle", 1); } }

  // ---- screen space ----
  ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  const sw = G.sw, sh = G.sh, hy = sh - 26;
  const anyL = e.flippers[0].pressed, anyR = e.flippers[1].pressed;
  const tri = (x, y, dx, col, a) => { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y - 12); ctx.lineTo(x + dx, y + 12); ctx.fill(); };
  tri(10, hy, 22, th.gold, anyL ? 0.7 : 0.25); tri(sw - 10, hy, -22, th.gold, anyR ? 0.7 : 0.25); ctx.globalAlpha = 1;
  ctx.setTransform(G.dpr / K, 0, 0, G.dpr / K, 0, 0);
  if (e.state === "bonus") { p.rect(0, sh / 2 - 22, sw, 44, "rgba(0,0,0,.6)"); p.text("BALL BONUS", sw / 2, sh / 2 - 12, th.gold, 3, "c"); }
  if (e.state === "ready" && !G.paused && Math.floor(t * 2) % 2) p.text("PULL AND RELEASE", sw / 2, sh - 60, "#fff", 2, "c");
  if (e.combo.n >= 2 && e.time - e.combo.t < 3.2) { const k2 = 1 - (e.time - e.combo.t) / 3.2; p.rect(sw / 2 - 52, 44, 104 * k2, 3, th.gold); p.text(`COMBO X${Math.min(8, e.combo.n)}`, sw / 2, 52, "#fff6c8", 2, "c"); }
  if (e.superT > 0) p.text(`SUPER BUMPERS ${Math.ceil(e.superT)}`, sw / 2, 76, "#ffe27a", 1.5, "c");
}
const LIGHT_COLS = ["#ff4a4a", "#ffd24a", "#5bd678", "#5aa8ff", "#ff7ad9"];
// Additive light show: every playfield feature blinks, chases or flares on hits; big events strobe the whole table.
function drawLightShow(p, d, e, t) {
  const ctx2 = p.c, th = d.theme, F = G.flash, ph = Math.floor(t * 8);
  G.flash = Math.max(0, F - 1 / 60 * 1.6);
  const glow = (x, y, r, col, a) => { ctx2.globalAlpha = a * 0.3; p.disc(x, y, r * 1.7, col); ctx2.globalAlpha = a * 0.6; p.disc(x, y, r, col); ctx2.globalAlpha = Math.min(1, a); p.disc(x, y, r * 0.45, "#fff"); };
  ctx2.save(); ctx2.globalCompositeOperation = "lighter";
  // whole-table strobe on big events
  if (F > 0.25) { ctx2.globalAlpha = Math.min(0.28, F * 0.2) * (ph & 1 ? 1 : 0.4); p.rect(0, 0, W, H, LIGHT_COLS[ph % 5]); }
  // pop bumpers: halo + ring of chasing lamps, all flare on a hit
  d.bumpers.forEach((b, i) => {
    const pl = e.bumperPulse[i], hot = e.superT > 0;
    ctx2.globalAlpha = 0.12 + 0.1 * Math.sin(t * 6 + i * 1.7) + pl * 0.6; p.disc(b.x, b.y, b.r + 7 + pl * 7, hot ? "#ffe27a" : LIGHT_COLS[(i + (ph >> 1)) % 5]);
    const n = 10;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + t * (i & 1 ? 1.5 : -1.5), on = pl > 0.15 || ((t * 9 - k) % n + n) % n < 3.2;
      if (on) glow(b.x + Math.cos(a) * (b.r + 3.6), b.y + Math.sin(a) * (b.r + 3.6), 1.5, pl > 0.15 ? "#fff6c8" : LIGHT_COLS[(k + i) % 5], 0.9);
    }
    if (pl > 0.3) { ctx2.globalAlpha = pl; p.ring(b.x, b.y, b.r + 2 + (1 - pl) * 10, "#fff", 1.4); }
  });
  // slingshots: running lights along the rubber, white-out on a hit
  e.slings.forEach((s, i) => {
    for (let k = 0; k < 6; k++) {
      const u = k / 5, x = s.a[0] + (s.c[0] - s.a[0]) * u + s.n[0] * 3, y = s.a[1] + (s.c[1] - s.a[1]) * u + s.n[1] * 3;
      const on = s.pulse > 0.1 || ((t * 10 - k) % 6 + 6) % 6 < 1.6;
      if (on) glow(x, y, 1.4, s.pulse > 0.1 ? "#fff" : LIGHT_COLS[(k + i * 2) % 5], 0.85);
    }
  });
  // targets blink in alternation; just-hit ones flash white
  e.targets.forEach((tg, i) => { if (tg.down) return; const on = tg.pulse > 0.2 || ((Math.floor(t * 5) + i) & 1);
    if (on) glow(tg.x + tg.w / 2, tg.y + tg.h / 2, 3.6, tg.pulse > 0.2 ? "#fff" : LIGHT_COLS[(i + ph) % 5], 0.55); });
  // ramp mouths, saucers, spinners, rollovers, lanes
  d.ramps.forEach((rp, i) => { for (let k = 0; k < 3; k++) if (((Math.floor(t * 6) + k + i) % 3) === 0) glow(rp.x - 6 + k * 6, rp.y - 8, 2, LIGHT_COLS[(k + i) % 5], 0.8); });
  d.saucers.forEach((sc, i) => { const on = (Math.floor(t * 4) + i) & 1; glow(sc.x, sc.y, sc.r + 2, LIGHT_COLS[(i + (ph >> 2)) % 5], on ? 0.35 : 0.15 + e.saucerPulse[i] * 0.5); });
  d.spinners.forEach((s, i) => { glow(s.x, s.y, 3 + (Math.floor(t * 7) + i & 1) * 1.5, LIGHT_COLS[(ph + i) % 5], 0.45); });
  d.stars.forEach((s, i) => { if (!e.starLit[i]) glow(s.x, s.y, 2.4, LIGHT_COLS[(ph + i) % 5], ((Math.floor(t * 4) + i) % 5) === 0 ? 0.8 : 0.25); });
  d.inlanes.forEach((l, i) => { glow(l.x, l.y, 3, LIGHT_COLS[(i + ph) % 5], e.inlit[i] ? 0.9 : ((Math.floor(t * 3) + i) & 1 ? 0.5 : 0.1)); });
  d.lanes.forEach((l, i) => { glow(l.x, l.y, 3.2, LIGHT_COLS[(i + ph) % 5], ((Math.floor(t * 3) + i) % 3) === 0 ? 0.8 : 0.2); });
  // arch bulbs strobe faster during events
  for (let i = 0; i < 17; i++) { const a = Math.PI + 0.12 + (i / 16) * (Math.PI - 0.24); if (F > 0.2 ? (ph + i) & 1 : ((t * 7 - i * 0.6) % 4 + 4) % 4 < 1) glow(115 + 99 * Math.cos(a), 140 + 99 * Math.sin(a), 2.8, LIGHT_COLS[(i + ph) % 5], 0.9); }
  ctx2.restore(); ctx2.globalAlpha = 1;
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

// ---------- title card table picker (swipeable carousel) ----------
const THUMB_Y0 = 24, THUMB_H = 400, THUMB_S = 2;   // table crop (logical units) and px per unit
const thumbCache = {};
// Two layers so the characters can be animated between them: back (art) and front (ramps, bulbs, bumpers, snow, vignette)
function renderThumb(def) {
  const bg = buildBackground(def), ramp = paintRamp(def), bump = bumperSprites(def);
  const mk = () => { const c = document.createElement("canvas"); c.width = W * THUMB_S; c.height = THUMB_H * THUMB_S; const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; return [c, x]; };
  const [back, bx] = mk(), [front, x] = mk();
  bx.drawImage(bg, 0, THUMB_Y0 * K, W * K, THUMB_H * K, 0, 0, back.width, back.height);
  x.drawImage(ramp, 0, THUMB_Y0 * K, W * K, THUMB_H * K, 0, 0, front.width, front.height);
  const k = THUMB_S / K, cols = ["#ff4a4a", "#ffd24a", "#5bd678", "#5aa8ff"];
  for (let i = 0; i < 17; i++) {            // lit bulbs round the arch
    const a = Math.PI + 0.12 + (i / 16) * (Math.PI - 0.24), bxp = (115 + 99 * Math.cos(a)) * THUMB_S, byp = (140 + 99 * Math.sin(a) - THUMB_Y0) * THUMB_S;
    x.globalAlpha = 0.35; x.fillStyle = cols[i % 4]; x.beginPath(); x.arc(bxp, byp, 9, 0, 6.3); x.fill();
    x.globalAlpha = 1; x.beginPath(); x.arc(bxp, byp, 4.2, 0, 6.3); x.fill();
  }
  def.bumpers.forEach((b, i) => {
    if (b.y < THUMB_Y0 - 20 || b.y > THUMB_Y0 + THUMB_H + 20) return;
    const fr = bump[i][0], cx = b.x * THUMB_S, cy = (b.y - THUMB_Y0) * THUMB_S;
    if (b.rudolph) { const g = x.createRadialGradient(cx, cy, 2, cx, cy, (b.r + 9) * THUMB_S); g.addColorStop(0, "rgba(255,60,60,.7)"); g.addColorStop(1, "rgba(255,60,60,0)"); x.fillStyle = g; x.fillRect(cx - 80, cy - 80, 160, 160); }
    x.drawImage(fr, cx - fr.width * k / 2, cy - fr.height * k / 2, fr.width * k, fr.height * k);
  });
  x.fillStyle = "#fff"; for (let i = 0; i < 70; i++) { x.globalAlpha = 0.35 + Math.random() * 0.4; x.fillRect(Math.random() * front.width, Math.random() * front.height, 2 + Math.random() * 2, 2 + Math.random() * 2); }
  x.globalAlpha = 1;
  const v = x.createRadialGradient(front.width / 2, front.height * 0.45, front.width * 0.35, front.width / 2, front.height * 0.45, front.height * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.4)"); x.fillStyle = v; x.fillRect(0, 0, front.width, front.height);
  return { def, back, front };
}
function drawThumb(cv, th, t) {
  const x = cv.getContext("2d");
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
  x.drawImage(th.back, 0, 0);
  x.save(); x.translate(0, -THUMB_Y0 * THUMB_S); x.imageSmoothingEnabled = false;
  drawBackFx(new Pix(x, THUMB_S), th.def, t);
  drawCast(new Pix(x, THUMB_S), th.def, t, true);
  x.restore();
  x.drawImage(th.front, 0, 0);
  // snowy foreground with the table's big animated mascots standing on it
  const gy = cv.height * 0.84, g = x.createLinearGradient(0, gy, 0, cv.height);
  g.addColorStop(0, "rgba(240,248,255,0)"); g.addColorStop(1, "rgba(240,248,255,.55)"); x.fillStyle = g; x.fillRect(0, gy, cv.width, cv.height - gy);
  x.save(); x.translate(0, -THUMB_Y0 * THUMB_S); x.imageSmoothingEnabled = false;
  drawMascots(new Pix(x, THUMB_S), th.def, t, THUMB_Y0 + THUMB_H - 5);
  x.restore();
  drawThumbTitle(x, cv.width, cv.height, th.def.name);
}
// Big table title across the top of the thumbnail (word-wrapped, gold fill, dark outline, red drop shadow)
function drawThumbTitle(x, w, h, name) {
  const words = name.toUpperCase().split(" "), lines = [];
  if (words.length <= 2) words.forEach(wd => lines.push(wd)); else { lines.push(words.slice(0, words.length - 1).join(" ")); lines.push(words[words.length - 1]); }
  const fam = "Fraunces, Georgia, serif", maxW = w * 0.9;
  let fs = h * 0.15;
  x.font = `800 ${fs}px ${fam}`;
  const widest = Math.max(...lines.map(l => x.measureText(l).width));
  if (widest > maxW) fs *= maxW / widest;
  x.font = `800 ${fs}px ${fam}`;
  const lh = fs * 1.02, top = h * 0.045, bh = lines.length * lh + h * 0.04;
  const g = x.createLinearGradient(0, 0, 0, top + bh + h * 0.04);
  g.addColorStop(0, "rgba(8,18,13,.78)"); g.addColorStop(0.8, "rgba(8,18,13,.55)"); g.addColorStop(1, "rgba(8,18,13,0)");
  x.fillStyle = g; x.fillRect(0, 0, w, top + bh + h * 0.04);
  x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
  lines.forEach((l, i) => {
    const cy = top + h * 0.02 + lh * (i + 0.5);
    x.lineWidth = fs * 0.2; x.strokeStyle = "#0d1c15"; x.strokeText(l, w / 2, cy + fs * 0.05);
    x.fillStyle = "#c8323c"; x.fillText(l, w / 2, cy + fs * 0.07);
    x.lineWidth = fs * 0.16; x.strokeText(l, w / 2, cy);
    x.fillStyle = "#ffd166"; x.fillText(l, w / 2, cy);
  });
}
let thumbTimer = 0;
function startThumbAnim() {
  clearInterval(thumbTimer);
  thumbTimer = setInterval(() => {
    const d = $("tblPick"), ov = $("overlay");
    if (!d || !document.body.contains(d) || G.active || !ov || !ov.classList.contains("show") || document.hidden) return;
    const cv = d.querySelector(".sl.on canvas.im"); if (!cv) return;
    const th = thumbCache[d.querySelector(".sl.on").dataset.t]; if (th) drawThumb(cv, th, performance.now() / 1000);
  }, 70);
}
function paintThumbs(slides) {
  const todo = TABLES.filter(t => slides[t.id]);
  const next = () => {
    const t = todo.shift(); if (!t) return;
    const host = slides[t.id], old = host.querySelector(".im");
    if (old && !old.dataset.done && document.body.contains(host)) {
      const th = thumbCache[t.id] || (thumbCache[t.id] = renderThumb(t));
      const cc = document.createElement("canvas"); cc.width = th.back.width; cc.height = th.back.height;
      cc.className = "im"; cc.dataset.done = "1"; drawThumb(cc, th, 0.35 + t.id.length); old.replaceWith(cc);
    }
    setTimeout(next, 30);
  };
  const fontsReady = (document.fonts && document.fonts.load) ? Promise.race([document.fonts.load("800 48px Fraunces", "SANTA"), new Promise(r => setTimeout(r, 1500))]).catch(() => {}) : Promise.resolve();
  fontsReady.then(() => setTimeout(next, 20));
  startThumbAnim();
}
function bestFor(id) { try { return +localStorage.getItem(id === "3d" ? "jingleflip_high" : "jingleflip_high_" + id) || 0; } catch (e) { return 0; } }

function buildPicker() {
  const c = $("card"); if (!c || !$("playBtn") || $("tblPick")) return;
  ensureCanvas();
  const rows = TABLES.map(t => ({ id: t.id, n: t.name, s: t.blurb, tag: "RETRO 2D" }));
  const div = document.createElement("div"); div.id = "tblPick";
  div.innerHTML = `<div class="tph">SWIPE TO CHOOSE YOUR TABLE</div>
    <button class="ar l" aria-label="Previous table">‹</button><button class="ar r" aria-label="Next table">›</button>
    <div class="trk" role="listbox" aria-label="Tables">` + rows.map(r => {
      const hs = bestFor(r.id);
      return `<button class="sl" role="option" data-t="${r.id}" aria-label="${r.n}">` +
        `<div class="im"></div>` +
        `<span class="cap"><b>${r.n}</b><em>${r.tag}${hs ? " · BEST " + fmt(hs) : ""}</em></span></button>`;
    }).join("") + `</div><div class="dots">${rows.map(() => "<i></i>").join("")}</div><div class="blurb"></div>`;
  c.insertBefore(div, $("lbBox") || $("playBtn"));
  c.insertBefore($("playBtn"), $("lbBox") || null);          // Play sits right under the carousel
  const trk = div.querySelector(".trk"), sl = [...div.querySelectorAll(".sl")], dots = [...div.querySelectorAll(".dots i")];
  const arL = div.querySelector(".ar.l"), arR = div.querySelector(".ar.r");
  let cur = Math.max(0, rows.findIndex(r => r.id === sel));
  const centreOf = i => sl[i].offsetLeft - (trk.clientWidth - sl[i].offsetWidth) / 2;
  const mark = i => {
    sl.forEach((e, j) => { e.classList.toggle("on", j === i); e.setAttribute("aria-selected", j === i); });
    dots.forEach((d, j) => d.classList.toggle("on", j === i));
    arL.disabled = i === 0; arR.disabled = i === sl.length - 1;
    div.querySelector(".blurb").textContent = rows[i].s;
  };
  const go = (i, smooth = true) => { i = Math.max(0, Math.min(sl.length - 1, i)); trk.scrollTo({ left: centreOf(i), behavior: smooth ? "smooth" : "auto" }); };
  const pick = i => {
    if (i === cur && sel === rows[i].id) { mark(i); return; }
    cur = i; sel = rows[i].id; try { localStorage.setItem(SEL_KEY, sel); } catch (e) {}
    window.jfTrack && jfTrack("table_select", { table: sel });
    mark(i); SFX.flipTable(); try { navigator.vibrate && navigator.vibrate(6); } catch (e) {}
  };
  let raf = 0;
  trk.addEventListener("scroll", () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0; const mid = trk.scrollLeft + trk.clientWidth / 2; let best = 0, bd = 1e9;
      sl.forEach((e, j) => { const d = Math.abs(e.offsetLeft + e.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = j; } });
      pick(best);
    });
  }, { passive: true });
  sl.forEach((e, j) => e.addEventListener("click", () => { if (j !== cur) go(j); }));
  arL.addEventListener("click", () => go(cur - 1)); arR.addEventListener("click", () => go(cur + 1));
  // desktop: mouse drag to swipe
  let drag = null;
  trk.addEventListener("pointerdown", ev => { if (ev.pointerType === "mouse") drag = { x: ev.clientX, l: trk.scrollLeft, moved: false }; });
  window.addEventListener("pointermove", ev => { if (!drag) return; const dx = ev.clientX - drag.x; if (Math.abs(dx) > 4) { drag.moved = true; trk.style.scrollSnapType = "none"; trk.scrollLeft = drag.l - dx; } });
  window.addEventListener("pointerup", () => { if (!drag) return; const m = drag.moved; drag = null; trk.style.scrollSnapType = ""; if (m) go(cur); });
  trk.addEventListener("click", ev => { if (drag && drag.moved) ev.stopPropagation(); }, true);
  mark(cur); go(cur, false);
  requestAnimationFrame(() => { go(cur, false); });
  paintThumbs(Object.fromEntries(sl.map(e => [e.dataset.t, e])));
  div._go = go; div._cur = () => cur;
}
window.addEventListener("keydown", ev => {
  const d = $("tblPick"); if (!d || G.active || !$("overlay").classList.contains("show")) return;
  if (ev.code === "ArrowLeft") { ev.preventDefault(); d._go(d._cur() - 1); } else if (ev.code === "ArrowRight") { ev.preventDefault(); d._go(d._cur() + 1); }
});

function init() {
  const card = $("card"), app = $("app");
  new MutationObserver(buildPicker).observe(card, { childList: true });
  buildPicker();
  // Play button: intercept in the capture phase when a 2D table is chosen
  card.addEventListener("click", ev => {
    if (ev.target.closest && ev.target.closest("#playBtn")) { ev.stopImmediatePropagation(); ev.preventDefault(); audio(); start(sel); }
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
