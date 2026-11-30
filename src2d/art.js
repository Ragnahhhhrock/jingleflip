// Procedural hi-res pixel art: playfield backgrounds, bumper / flipper / ball sprites.
import { Pix, mkCanvas, flipX, rng, shade } from "./pix.js";
import { W, H, K, YF, FLIPPERS, MIRROR, UPPER_L, UPPER_LEDGE, LANE_FLOOR, baseChains, baseSlings, mx } from "./tables.js";

const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mul = (c, k) => c.map(v => Math.max(0, Math.min(255, Math.round(v * k))));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// per-pixel raster: fn(x,y) -> [r,g,b,(a)] | null
function raster(w, h, fn) {
  const [c, ctx] = mkCanvas(w, h), id = ctx.createImageData(w, h), d = id.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = fn(x, y); if (!v) continue;
    const i = (y * w + x) * 4; d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = v[3] === undefined ? 255 : v[3];
  }
  ctx.putImageData(id, 0, 0);
  return c;
}

// ---------- decor stamps (logical units) ----------
function tree(p, x, y, s = 1) {
  const g1 = "#1f7a3a", g2 = "#2e9a4c", g3 = "#155a2a";
  p.rect(x - 1, y + 14 * s, 3, 4 * s, "#6b3f1f");
  for (let i = 0; i < 3; i++) {
    const w = (5 + i * 3) * s, yy = y + i * 4 * s;
    p.tri([x, yy - 2 * s], [x - w, yy + 6 * s], [x + w, yy + 6 * s], i % 2 ? g1 : g2);
    p.line(x - w, yy + 6 * s, x + w, yy + 6 * s, g3);
    p.rect(x - 1, yy - 1 * s, 2, 1, "#ffffff");
  }
  p.rect(x - 1, y - 4 * s, 3, 3, "#ffd34d");
  p.px(x - 3, y + 4 * s, "#e23d3d"); p.px(x + 4, y + 7 * s, "#4da3ff"); p.px(x - 4, y + 11 * s, "#ffd34d"); p.px(x + 2, y + 2 * s, "#4da3ff");
}
function present(p, x, y, w, h, box, ribbon) {
  p.rect(x, y, w, h, box);
  p.rect(x, y, w, 1, "rgba(255,255,255,.35)");
  p.rect(x + w - 1, y, 1, h, "rgba(0,0,0,.25)");
  p.rect(x + Math.floor(w / 2), y, 1 + (w > 9 ? 1 : 0), h, ribbon);
  p.rect(x, y + Math.floor(h / 2), w, 1, ribbon);
  p.rect(x + Math.floor(w / 2) - 2, y - 2, 2, 2, ribbon); p.rect(x + Math.floor(w / 2) + 1, y - 2, 2, 2, ribbon);
}
function snowman(p, x, y) {
  p.disc(x, y + 11, 6, "#f4f8ff"); p.disc(x, y + 3, 4.5, "#f4f8ff"); p.disc(x, y - 4, 3.5, "#f4f8ff");
  p.disc(x + 1, y + 12, 5, "rgba(150,170,210,.35)");
  p.rect(x - 4, y - 8, 9, 1, "#222"); p.rect(x - 2, y - 12, 5, 4, "#222"); p.rect(x - 2, y - 9, 5, 1, "#d52b2b");
  p.px(x - 1, y - 5, "#111"); p.px(x + 1, y - 5, "#111"); p.px(x, y - 4, "#ff8a1f"); p.px(x + 1, y - 4, "#ff8a1f");
  p.rect(x - 4, y - 1, 9, 2, "#d52b2b"); p.px(x, y + 4, "#222"); p.px(x, y + 8, "#222");
}
function candyCane(p, x, y, h) {
  for (let i = 0; i < h; i++) p.rect(x, y + i, 3, 1, Math.floor(i / 2) % 2 ? "#ffffff" : "#d52b2b");
  p.rect(x + 3, y, 3, 1, "#d52b2b"); p.rect(x + 5, y + 1, 1, 2, "#ffffff");
}
function star(p, x, y, col, s = 1) {
  p.rect(x, y - 2 * s, 1, 5 * s, col); p.rect(x - 2 * s, y, 5 * s, 1, col);
  p.px(x - 1, y - 1, col); p.px(x + 1, y - 1, col); p.px(x - 1, y + 1, col); p.px(x + 1, y + 1, col);
}
function gear(p, cx, cy, r, col, teeth = 14) {
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    p.disc(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2), 2.5, col);
  }
  p.disc(cx, cy, r, col);
}
function gumdrop(p, x, y, col) {
  p.disc(x, y, 3, col); p.rect(x - 3, y + 1, 7, 3, col); p.px(x - 1, y - 1, "rgba(255,255,255,.7)");
  for (let i = 0; i < 4; i++) p.px(x - 2 + i * 1.5, y + 2 + (i % 2), "rgba(255,255,255,.55)");
}
function cookie(p, x, y) {
  const b = "#c47a3a", d = "#9a5a26";
  p.disc(x, y - 6, 3, b); p.rect(x - 5, y - 3, 11, 3, b); p.rect(x - 3, y, 7, 5, b); p.rect(x - 3, y + 5, 3, 4, b); p.rect(x + 1, y + 5, 3, 4, b);
  p.px(x - 1, y - 7, "#fff"); p.px(x + 1, y - 7, "#fff"); p.line(x - 1, y - 4, x + 1, y - 4, "#ff4d6d"); p.px(x, y + 1, "#ff4d6d"); p.px(x, y + 3, "#ff4d6d");
  p.rect(x - 5, y - 3, 11, 1, "#fff"); p.rect(x - 3, y + 8, 3, 1, d); p.rect(x + 1, y + 8, 3, 1, d);
}
function house(p, x, y) {
  p.rect(x - 10, y, 21, 14, "#b9692e"); p.rect(x - 10, y + 12, 21, 2, "#8a4a1f");
  p.tri([x - 13, y + 1], [x, y - 11], [x + 14, y + 1], "#fff4f0");
  p.line(x - 13, y + 1, x, y - 11, "#f06a8c", 2); p.line(x, y - 11, x + 14, y + 1, "#f06a8c", 2);
  p.rect(x - 2, y + 6, 5, 8, "#5a2e14"); p.rect(x - 8, y + 4, 4, 4, "#ffd166"); p.rect(x + 5, y + 4, 4, 4, "#ffd166");
  for (let i = -9; i < 10; i += 4) { p.px(x + i, y + 1, "#fff"); p.px(x + i + 1, y + 2, "#fff"); }
  gumdrop(p, x - 8, y + 12, "#7bd88f"); gumdrop(p, x + 8, y + 12, "#ff8a65");
}
function loco(p, x, y) {
  p.rect(x - 22, y - 6, 28, 12, "#7a1d1d"); p.rect(x - 22, y - 6, 28, 2, "#b02a2a");
  p.rect(x + 6, y - 12, 14, 18, "#262c3f"); p.rect(x + 8, y - 10, 10, 6, "#ffd24a");
  p.rect(x - 18, y - 14, 5, 8, "#262c3f"); p.rect(x - 19, y - 16, 7, 3, "#262c3f");
  p.rect(x - 24, y + 4, 4, 4, "#d9dfec");
  for (const wx of [-14, -4, 12]) { p.disc(wx + x, y + 8, 4, "#101520"); p.disc(wx + x, y + 8, 2, "#b9c3d6"); }
  p.rect(x - 22, y + 6, 42, 1, "#d9dfec");
  p.disc(x - 15, y - 20, 3, "rgba(255,255,255,.7)"); p.disc(x - 9, y - 25, 4, "rgba(255,255,255,.5)");
}
function mountain(p, x, y, w, h, col, snow) {
  p.tri([x - w, y + h], [x, y], [x + w, y + h], col);
  p.tri([x - w * 0.28, y + h * 0.28], [x, y], [x + w * 0.28, y + h * 0.28], snow);
}
function soldier(p, x, y) { // nutcracker, for decor
  p.rect(x - 4, y - 2, 9, 12, "#d52b2b"); p.rect(x - 4, y + 5, 9, 1, "#e8b84a");
  p.rect(x - 3, y - 8, 7, 6, "#f2c19a"); p.rect(x - 4, y - 14, 9, 6, "#222"); p.rect(x - 4, y - 9, 9, 1, "#e8b84a");
  p.rect(x - 3, y + 10, 3, 4, "#2a3a6a"); p.rect(x + 1, y + 10, 3, 4, "#2a3a6a");
}

// ---------- base gradient ----------
function gradient(p, stops, y0, y1) {
  const cols = stops.map(rgb), n = cols.length - 1, rows = Math.round((y1 - y0) * K);
  for (let r = 0; r < rows; r += 3) {
    const t = r / rows, f = Math.min(n - 1e-6, t * n), i = Math.floor(f), c = mix(cols[i], cols[i + 1], f - i);
    p.c.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; p.c.fillRect(0, Math.round(y0 * K) + r, W * K, 3);
  }
}

// ---------- rails ----------
function sample(pts, step) {
  const out = []; let d = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k < n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, d + (L * k) / n]);
    d += L;
  }
  const l = pts[pts.length - 1]; out.push([l[0], l[1], d]);
  return out;
}
function paintRails(p, chains, th) {
  const T = Math.round(2.6 * K), o = Math.floor(T / 2);
  for (const ch of chains) {
    const tr = sample(ch.pts, 0.34);
    p.c.fillStyle = "rgba(0,0,0,.42)";
    for (const [x, y] of tr) p.c.fillRect(Math.round(x * K) - o + 3, Math.round(y * K) - o + 5, T, T);
    for (const [x, y, d] of tr) {
      const col = th.kind === "express" ? (Math.floor(d / 4) % 2 ? th.rail : "#cdd6e6") : (Math.floor(d / 2.2) % 2 ? th.rail : th.rail2);
      p.c.fillStyle = col; p.c.fillRect(Math.round(x * K) - o, Math.round(y * K) - o, T, T);
    }
    p.c.fillStyle = "rgba(255,255,255,.6)";
    for (const [x, y] of tr) p.c.fillRect(Math.round(x * K) - o, Math.round(y * K) - o, T, 1);
    p.c.fillStyle = "rgba(0,0,0,.28)";
    for (const [x, y] of tr) p.c.fillRect(Math.round(x * K) - o, Math.round(y * K) + o, T, 1);
  }
}

// ---------- centrepiece pieces ----------
export const TEAM = { x0: 46, y0: 312, dx: 26, dy: 5, n: 4 };
export const SLEIGH = { x: 140, y: 330 };
function reindeer(p, x, y, rudolph, phase) {
  const br = "#8a5a2b", hi = "#b07a43", lo = "#5e3b1b", ant = "#e8d6a0";
  const o = phase ? 2 : 0;
  p.rect(x + 1 + o, y + 11, 2, 6, lo); p.rect(x + 4 - o, y + 11, 2, 6, br);
  p.rect(x + 11 - o, y + 11, 2, 6, lo); p.rect(x + 14 + o, y + 11, 2, 6, br);
  p.rect(x + 1 + o, y + 16, 3, 1, "#222"); p.rect(x + 14 + o, y + 16, 3, 1, "#222");
  p.rect(x, y + 3, 17, 9, br); p.rect(x, y + 3, 17, 2, hi); p.rect(x + 2, y + 10, 13, 2, "#d9c19a");
  p.rect(x + 16, y + 3, 2, 3, "#fff");
  p.rect(x - 2, y - 2, 4, 8, br); p.rect(x - 2, y - 2, 1, 7, hi);
  p.rect(x - 8, y - 4, 8, 5, br); p.rect(x - 8, y - 4, 8, 1, hi); p.rect(x - 9, y - 2, 3, 3, "#d9c19a");
  p.px(x - 5, y - 3, "#111"); p.rect(x - 1, y - 6, 2, 3, br);
  p.line(x - 3, y - 5, x - 4, y - 10, ant, 1); p.line(x - 4, y - 8, x - 7, y - 11, ant, 1); p.line(x - 3, y - 7, x, y - 11, ant, 1); p.line(x - 4, y - 10, x - 2, y - 13, ant, 1);
  p.rect(x + 3, y + 3, 2, 9, "#d52b2b"); p.rect(x + 10, y + 3, 1, 9, "#e0b04b");
  p.px(x + 4, y + 12, "#ffd34d"); p.px(x + 11, y + 12, "#ffd34d");
  if (rudolph) { p.disc(x - 10, y - 1, 3, "#d11"); p.px(x - 11, y - 2, "#ff9a9a"); }
}
function sleigh(p, x, y) {
  p.line(x - 2, y + 22, x + 52, y + 22, "#d9b44a", 2); p.line(x - 2, y + 22, x - 6, y + 14, "#d9b44a", 2); p.disc(x - 7, y + 12, 2, "#d9b44a");
  p.rect(x + 6, y + 17, 2, 6, "#8a6a1f"); p.rect(x + 36, y + 17, 2, 6, "#8a6a1f");
  p.rect(x, y + 8, 50, 11, "#c0262d"); p.rect(x, y + 8, 50, 2, "#e24a4a"); p.rect(x, y + 17, 50, 2, "#7d1717");
  p.rect(x - 2, y + 4, 6, 12, "#c0262d"); p.rect(x - 2, y + 4, 6, 2, "#e24a4a");
  p.rect(x + 2, y + 12, 46, 1, "#e0b04b"); p.rect(x, y + 8, 50, 1, "#fff");
  p.disc(x + 40, y + 3, 9, "#7a4a1f"); p.rect(x + 31, y + 3, 18, 6, "#7a4a1f"); p.rect(x + 36, y - 6, 8, 3, "#5e3a14");
  p.rect(x + 33, y - 3, 6, 5, "#2e9a4c"); p.rect(x + 35, y - 3, 1, 5, "#ffd34d");
  p.rect(x + 40, y - 5, 6, 6, "#3a7bd5"); p.rect(x + 42, y - 5, 1, 6, "#fff");
  const sx = x + 16, sy = y + 2;
  p.rect(sx - 6, sy - 2, 13, 11, "#d52b2b"); p.rect(sx - 6, sy + 4, 13, 2, "#111"); p.rect(sx - 1, sy + 4, 3, 2, "#ffd34d");
  p.rect(sx - 6, sy - 2, 2, 11, "#fff"); p.rect(sx + 5, sy - 2, 2, 11, "#fff");
  p.disc(sx, sy - 8, 5, "#f2c19a"); p.rect(sx - 5, sy - 7, 11, 6, "#fff"); p.rect(sx - 3, sy - 9, 7, 2, "#f2c19a");
  p.px(sx - 2, sy - 10, "#111"); p.px(sx + 2, sy - 10, "#111"); p.px(sx, sy - 8, "#e07a7a");
  p.tri([sx - 5, sy - 11], [sx + 6, sy - 11], [sx + 7, sy - 22], "#d52b2b"); p.rect(sx - 6, sy - 13, 13, 3, "#fff"); p.disc(sx + 8, sy - 23, 2.5, "#fff");
  p.line(sx - 8, sy + 1, x - 2, y + 8, "#e0b04b", 1);
}
function paintCentre(p, th) {
  const r = rng(99);
  for (let i = 0; i < 30; i++) star(p, Math.round(100 + r() * 100), Math.round(290 + r() * 90), i % 3 ? "rgba(255,240,170,.35)" : "rgba(255,255,255,.7)");
  for (const [cx, cy, rr] of [[40, 360, 10], [62, 356, 14], [86, 362, 10], [120, 378, 12], [145, 380, 10], [100, 392, 9]]) p.disc(cx, cy, rr, "rgba(255,255,255,.10)");
  const T = TEAM;
  p.poly([[40, 318], [66, 323], [92, 328], [118, 333], [SLEIGH.x - 2, 338]], "#e0b04b", 0.8);
  // reindeer team + sleigh are animated sprites: see drawCast
  p.disc(172, 372, 14, "rgba(240,248,255,.25)"); // snowdrift under the lock
}


// ---------- animated cast (drawn every frame between the background and the ball layer) ----------
const sn = Math.sin, rd = Math.round;
function snowmanA(p, x, y, t, ph) {
  const b = rd(sn(t * 2 + ph)), w = sn(t * 5 + ph), c = p.c;
  p.line(x - 4, y + 2 + b, x - 10, y - 2 + b + w * 3, "#6b3f1f", 1); p.line(x + 5, y + 2 + b, x + 11, y - 2 + b - w * 3, "#6b3f1f", 1);
  snowman(p, x, y + b);
  p.px(x - 11, y - 3 + b + w * 3, "#6b3f1f"); p.px(x + 11, y - 3 + b - w * 3, "#6b3f1f");
  c.globalAlpha = 0.9; p.rect(x + 3, y + 1 + b, 2, 5 + rd(w), "#d52b2b"); c.globalAlpha = 1; // scarf tail swings
}
function soldierA(p, x, y, t, ph) {
  const m = sn(t * 6 + ph); y -= rd(Math.abs(m) * 1.2);
  const l = rd(m * 1.5);
  p.rect(x - 4, y - 2, 9, 12, "#d52b2b"); p.rect(x - 4, y + 5, 9, 1, "#e8b84a"); p.rect(x - 1, y - 2, 3, 12, "rgba(255,255,255,.18)");
  p.rect(x - 3, y - 8, 7, 6, "#f2c19a"); p.rect(x - 4, y - 14, 9, 6, "#222"); p.rect(x - 4, y - 9, 9, 1, "#e8b84a"); p.rect(x - 1, y - 16, 3, 2, "#e8b84a");
  p.px(x - 2, y - 6, "#111"); p.px(x + 2, y - 6, "#111"); p.rect(x - 2, y - 4, 5, 1.2, sn(t * 3 + ph) > 0.4 ? "#7a1a1a" : "#fff");
  p.rect(x - 6, y - 1 + rd(m * 2), 2, 6, "#d52b2b"); p.rect(x + 5, y - 1 - rd(m * 2), 2, 6, "#d52b2b");
  p.rect(x - 6, y + 5 + rd(m * 2), 2, 1.5, "#fff"); p.rect(x + 5, y + 5 - rd(m * 2), 2, 1.5, "#fff");
  p.rect(x - 3, y + 10, 3, 4 + l, "#2a3a6a"); p.rect(x + 1, y + 10, 3, 4 - l, "#2a3a6a");
  p.rect(x - 3, y + 13 + l, 3, 1.5, "#111"); p.rect(x + 1, y + 13 - l, 3, 1.5, "#111");
}
function elfA(p, x, y, t, ph) {
  const w = sn(t * 7 + ph), b = rd(sn(t * 3 + ph)), hx = x + 1 + rd(w * 1.5);
  p.rect(x - 5, y + 3 + b, 2, 4, "#2e9a4c"); p.rect(x - 5, y + 6 + b, 2, 1.5, "#f2c19a");
  p.rect(x - 2, y + 9 + b, 2, 3 - b, "#7d1717"); p.rect(x + 1, y + 9 + b, 2, 3 - b, "#7d1717");
  p.rect(x - 3, y + 2 + b, 7, 7, "#2e9a4c"); p.rect(x - 3, y + 6 + b, 7, 1, "#ffd34d"); p.rect(x - 3, y + 2 + b, 7, 1, "#4cc16d");
  p.line(x + 3, y + 3 + b, x + 7, y - 3 + b + w * 2, "#2e9a4c", 1.6); p.disc(x + 7, y - 4 + b + w * 2, 1.4, "#f2c19a");
  p.px(x - 4, y - 1 + b, "#f2c19a"); p.px(x + 4, y - 1 + b, "#f2c19a");
  p.disc(x, y - 1 + b, 3.2, "#f2c19a"); p.px(x - 1.2, y - 2 + b, "#111"); p.px(x + 1.2, y - 2 + b, "#111"); p.px(x, y + b, "#e07a7a");
  p.tri([x - 3, y - 3 + b], [x + 3, y - 3 + b], [hx, y - 10 + b], "#d52b2b"); p.rect(x - 4, y - 4 + b, 9, 1.5, "#fff"); p.disc(hx, y - 10 + b, 1.3, "#ffd34d");
}
function locoA(p, x, y, t) {
  const c = p.c, jig = (Math.floor(t * 12) & 1) * 0.34, yy = y + jig;
  c.globalAlpha = 0.16 + 0.07 * sn(t * 9); p.tri([x - 24, yy + 3], [x - 56, yy - 10], [x - 56, yy + 16], "#fff2a8"); c.globalAlpha = 1;
  p.rect(x - 22, yy - 6, 28, 12, "#7a1d1d"); p.rect(x - 22, yy - 6, 28, 2, "#b02a2a"); p.rect(x - 22, yy + 3, 28, 1, "#4d1010");
  p.rect(x + 6, yy - 12, 14, 18, "#262c3f"); p.rect(x + 8, yy - 10, 10, 6, "#ffd24a");
  p.rect(x - 18, yy - 14, 5, 8, "#262c3f"); p.rect(x - 19, yy - 16, 7, 3, "#262c3f");
  p.rect(x - 24, yy + 4, 4, 4, "#d9dfec"); p.disc(x - 24, yy - 1, 2, "#fff6c8");
  p.rect(x - 22, yy + 6, 42, 1, "#d9dfec");
  const rodA = t * 5;
  for (const wx of [-14, -4, 12]) {
    const cx = wx + x, cy = yy + 8, a = rodA + wx * 0.2;
    p.disc(cx, cy, 4, "#101520"); p.disc(cx, cy, 2.4, "#b9c3d6");
    p.line(cx, cy, cx + Math.cos(a) * 3.4, cy + Math.sin(a) * 3.4, "#101520", 0.8); p.line(cx, cy, cx - Math.cos(a) * 3.4, cy - Math.sin(a) * 3.4, "#101520", 0.8);
  }
  p.line(x - 14 + Math.cos(rodA - 0.5) * 2, yy + 8 + Math.sin(rodA - 0.5) * 2, x + 12 + Math.cos(rodA - 0.5) * 2, yy + 8 + Math.sin(rodA - 0.5) * 2, "#d9dfec", 1);
  // conductor waving from the cab window
  const w = sn(t * 8);
  p.disc(x + 13, yy - 6, 2.4, "#f2c19a"); p.px(x + 12, yy - 7, "#111"); p.px(x + 14, yy - 7, "#111"); p.rect(x + 10, yy - 10, 6, 1.8, "#1c2a50"); p.rect(x + 9.5, yy - 8.4, 7, 0.8, "#1c2a50");
  p.line(x + 19, yy - 4, x + 24, yy - 9 + w * 2.5, "#1c2a50", 1.5); p.disc(x + 24.5, yy - 10 + w * 2.5, 1.5, "#fff");
  for (let i = 0; i < 5; i++) {           // chimney smoke drifting back
    const ph = (t * 0.55 + i / 5) % 1, sx = x - 15 + ph * 22 + sn(t * 2 + i) * 1.5, sy = yy - 18 - ph * 28;
    c.globalAlpha = (1 - ph) * 0.75; p.disc(sx, sy, 2.4 + ph * 4.5, "#eef3ff");
  }
  c.globalAlpha = 1;
}
function penguin(p, x, y, t, ph) {
  const w = sn(t * 5 + ph), bx = x + rd(w * 1.2), f = w > 0;
  p.line(bx - 4, y + 1, bx - 8, y + 3 + w * 3, "#10151f", 1.6); p.line(bx + 4, y + 1, bx + 8, y + 3 - w * 3, "#10151f", 1.6);
  p.rect(bx - 4 + (f ? 1 : 0), y + 9, 3.4, 1.6, "#ff9a1f"); p.rect(bx + 1 - (f ? 1 : 0), y + 9, 3.4, 1.6, "#ff9a1f");
  p.disc(bx, y + 4, 5, "#10151f"); p.disc(bx, y - 2, 4, "#10151f"); p.disc(bx, y + 5, 3.3, "#f4f8ff");
  p.rect(bx - 2.4, y - 3.4, 2, 2, "#fff"); p.rect(bx + 0.6, y - 3.4, 2, 2, "#fff"); p.px(bx - 1.4, y - 2.6, "#111"); p.px(bx + 1.6, y - 2.6, "#111");
  p.tri([bx - 1.6, y - 1], [bx + 1.6, y - 1], [bx, y + 1.6], "#ff9a1f");
  p.rect(bx - 3.5, y + 1, 7, 1.6, "#d52b2b"); p.rect(bx + 2.2, y + 2, 1.6, 4, "#d52b2b");
  p.tri([bx - 3.2, y - 4.6], [bx + 3.2, y - 4.6], [bx + 3 + w * 1.5, y - 10], "#d52b2b"); p.rect(bx - 3.8, y - 5.4, 7.6, 1.5, "#fff"); p.disc(bx + 3 + w * 1.5, y - 10, 1.3, "#fff");
}
function cookieA(p, x, y, t, ph) {
  const m = sn(t * 8 + ph), b = "#c47a3a", d = "#9a5a26"; y -= rd(Math.abs(m) * 2);
  const k1 = m > 0 ? 1 : 0;
  p.line(x - 1.5, y + 5, x - 4, y + 9 - k1, b, 2.4); p.line(x + 1.5, y + 5, x + 4, y + 8 + k1 - 1, b, 2.4);
  p.rect(x - 5, y + 8 - k1, 3, 1, "#fff"); p.rect(x + 2, y + 7 + k1, 3, 1, "#fff");
  p.line(x - 3, y + 0.5, x - 7, y - 3 + m * 3, b, 2.2); p.line(x + 3, y + 0.5, x + 7, y - 3 - m * 3, b, 2.2);
  p.disc(x - 7, y - 3.5 + m * 3, 1.3, "#fff"); p.disc(x + 7, y - 3.5 - m * 3, 1.3, "#fff");
  p.rect(x - 3, y, 7, 5, b); p.rect(x - 3, y + 4, 7, 1, d); p.disc(x, y - 6, 3.1, b);
  p.px(x - 1, y - 7, "#fff"); p.px(x + 1, y - 7, "#fff"); p.px(x - 1, y - 7, "#222"); p.px(x + 1, y - 7, "#222");
  p.line(x - 1, y - 4.4, x + 1, y - 4.4, "#ff4d6d"); p.rect(x - 3, y - 3, 7, 1, "#fff");
  p.px(x, y + 1, "#ff4d6d"); p.px(x, y + 3, "#ff4d6d");
}
function houseFx(p, x, y, t, ph) {
  const c = p.c, fl = 0.3 + 0.18 * sn(t * 3 + ph);
  c.globalAlpha = fl; p.rect(x - 9, y + 3, 6, 6, "#fff2a8"); p.rect(x + 4, y + 3, 6, 6, "#fff2a8"); c.globalAlpha = 1;
  p.rect(x + 6, y - 11, 4, 6, "#8a4a1f"); p.rect(x + 6, y - 11, 4, 1, "#fff4f0");
  for (let i = 0; i < 4; i++) { const q = (t * 0.45 + i / 4 + ph) % 1; c.globalAlpha = (1 - q) * 0.8; p.disc(x + 8 + sn(t * 2 + i) * 2 + q * 6, y - 14 - q * 20, 1.6 + q * 3, "#fff4f0"); }
  c.globalAlpha = 1;
}
export function drawCast(p, def, t, thumb = false) {
  const c = p.c, T = TEAM, kind = def.theme.kind;
  // table-specific characters (the menu thumbnail shows them large instead, see drawMascots)
  if (thumb) { /* skipped */ } else if (kind === "workshop") {
    snowmanA(p, 104, 560, t, 0); snowmanA(p, 126, 381, t, 1.7);
    soldierA(p, 22, 410, t, 0); soldierA(p, 186, 412, t, 3.1); soldierA(p, 84, 392, t, 1.2);
    elfA(p, 46, 393, t, 0.5); elfA(p, 26, 938, t, 1.4); elfA(p, 182, 940, t, 2.6);
  } else if (kind === "express") {
    locoA(p, 104, 410, t);
    penguin(p, 44, 394, t, 0); penguin(p, 148, 396, t, 2.2); penguin(p, 28, 760, t, 1.1); penguin(p, 182, 782, t, 3.3);
  } else {
    cookieA(p, 46, 394, t, 0); cookieA(p, 84, 397, t, 1.6); cookieA(p, 122, 394, t, 3.2); cookieA(p, 70, 700, t, 0.8);
    houseFx(p, 60, 430, t, 0); houseFx(p, 150, 626, t, 1.3); houseFx(p, 40, 830, t, 2.1);
  }
  // Santa's sleigh and the reindeer team (every table)
  for (let i = 0; i < T.n; i++) {
    const hop = rd(sn(t * 7 + i * 1.3));
    reindeer(p, T.x0 + T.dx * i, T.y0 + T.dy * i + hop, i === 0, Math.floor(t * 7 + i * 0.5) & 1);
  }
  const sb = rd(sn(t * 3)), sx = SLEIGH.x + 16, sy = SLEIGH.y + sb + 2, w = sn(t * 8);
  sleigh(p, SLEIGH.x, SLEIGH.y + sb);
  p.line(sx + 6, sy + 1, sx + 11 + w * 2, sy - 7, "#d52b2b", 2.2); p.disc(sx + 11.5 + w * 2.5, sy - 8, 1.8, "#fff");
  if (sn(t * 1.7) > 0.93) p.rect(sx - 3, sy - 10, 6, 1, "#f2c19a"); // blink
  for (let i = 0; i < 6; i++) {            // sleigh sparkle trail
    const ph = (t * 0.8 + i / 6) % 1; c.globalAlpha = (1 - ph) * 0.9;
    star(p, rd(SLEIGH.x + 52 + ph * 20 + i * 2), rd(SLEIGH.y + 12 + sn(i * 2.1 + t) * 6 + ph * 10), "#fff2a8", 0.6);
  }
  c.globalAlpha = 1;
}

// ---------- background ----------
function themeScenery(p, def, r) {
  const th = def.theme;
  if (th.kind === "workshop") {
    for (let y = 8; y < H; y += 8) for (let x = ((y / 8) & 1) * 4; x < W; x += 8) p.px(x, y, "rgba(0,0,0,.16)");
    gear(p, 104, 214, 46, "#1f5238", 16); p.disc(104, 214, 30, "#1c4a34"); p.disc(104, 214, 10, "#1f5238");
    gear(p, 40, 610, 18, "#1f5238", 10); gear(p, 186, 560, 14, "#1f5238", 8); gear(p, 104, 790, 34, "#1d4c34", 14); p.disc(104, 790, 22, "#1a4430");
    gear(p, 28, 760, 12, "#1d4c34", 8); gear(p, 186, 700, 10, "#1d4c34", 8);
    tree(p, 34, 176, 1); tree(p, 176, 176, 1);
    present(p, 60, 600, 12, 9, "#d52b2b", "#ffd34d"); present(p, 46, 607, 10, 8, "#3a7bd5", "#fff");
    present(p, 138, 602, 12, 9, "#ffd34d", "#d52b2b"); present(p, 152, 609, 9, 8, "#2e9a4c", "#fff");
    present(p, 20, 950, 12, 9, "#3a7bd5", "#fff"); present(p, 176, 952, 12, 9, "#d52b2b", "#ffd34d");
    candyCane(p, 100, 930, 14); candyCane(p, 112, 930, 14);
    p.text("SANTA'S", 115, 42, th.gold, 2, "c"); p.text("WORKSHOP", 115, 56, th.ink, 2, "c");
    p.text("JINGLE FLIP", 104, 408, "#2f6b4d", 2, "c"); p.text("TOY SHOP", 104, 690, "#2f6b4d", 1, "c");
    for (let i = 0; i < 50; i++) star(p, Math.round(r() * 180 + 14), Math.round(r() * 1000 + 20), "rgba(255,255,255,.07)");
  } else if (th.kind === "express") {
    for (let i = 0; i < 160; i++) p.px(Math.round(r() * 190 + 10), Math.round(r() * 1000 + 20), i % 7 === 0 ? "#fff" : "rgba(210,225,255,.55)");
    star(p, 30, 120, "#fff2a8"); star(p, 196, 190, "#fff2a8"); star(p, 100, 470, "#fff2a8");
    p.disc(180, 100, 9, "#e9f2ff"); p.disc(184, 97, 8, th.b);
    mountain(p, 50, 560, 60, 60, "#1c3566", "#e8f1ff"); mountain(p, 170, 590, 50, 50, "#1c3566", "#e8f1ff"); mountain(p, 110, 820, 70, 70, "#183060", "#e8f1ff");
    const trk = [];
    for (let t = 0; t <= 1; t += 0.01) trk.push([8 + t * 192, 430 + Math.sin(t * Math.PI) * -34]);
    for (let i = 0; i < trk.length; i += 3) p.rect(trk[i][0] - 1, trk[i][1] - 4, 2, 9, "#4a3624");
    p.poly(trk.map(q => [q[0], q[1] - 3]), "#9aa6bd", 1); p.poly(trk.map(q => [q[0], q[1] + 3]), "#9aa6bd", 1);
    tree(p, 34, 176, 1); tree(p, 176, 176, 1); tree(p, 30, 870, 1); tree(p, 180, 1000, 1);
    p.text("NORTH POLE", 115, 42, th.ink, 2, "c"); p.text("EXPRESS", 115, 56, th.gold, 2, "c");
    p.text("ALL ABOARD", 104, 690, "#33508a", 1, "c");
  } else {
    for (let y = 8; y < H; y += 6) for (let x = ((y / 6) & 1) * 3; x < W; x += 6) p.px(x, y, "rgba(255,255,255,.07)");
    for (let i = 0; i < 50; i++) gumdrop(p, Math.round(r() * 170 + 20), Math.round(r() * 1000 + 160), ["#ff8aa8", "#7bd88f", "#ffb86b", "#b79bff"][i % 4]);
    house(p, 60, 430); house(p, 150, 626); house(p, 40, 830);
    candyCane(p, 20, 360, 16); candyCane(p, 188, 580, 16); candyCane(p, 100, 930, 14);
    p.text("GINGERBREAD", 115, 42, th.ink, 2, "c"); p.text("VILLAGE", 115, 56, th.gold, 2, "c");
    for (let x = 0; x < W; x += 12) { p.disc(x + 6, 5, 5, "#fff4f0"); p.disc(x + 6, H - 3, 4, "#fff4f0"); }
  }
}

function paintFixtures(p, def, chains, slings) {
  const th = def.theme;
  // plunger lane
  p.rect(201, 150, 21, H - 150, "#0b0d14");
  for (let y = 1080; y > 300; y -= 38) p.tri([211, y - 9], [205, y], [217, y], th.gold);
  p.rect(201, LANE_FLOOR, 21, H - LANE_FLOOR, "#14161d");
  p.text("PULL", 211, H - 14, th.gold, 1, "c");
  // slings
  for (const s of slings) { p.tri(s.pts[0], s.pts[1], s.pts[2], "#7d1717"); p.tri([s.pts[0][0] + 3, s.pts[0][1] + 6], [s.pts[0][0] + 3, s.pts[1][1] - 6], [s.pts[2][0] - 6, s.pts[2][1] - 4], "rgba(255,255,255,.12)"); }
  paintRails(p, chains, th);
  for (const s of slings) { p.poly(s.pts, th.rail2, 2, true); p.line(s.pts[0][0], s.pts[0][1], s.pts[2][0], s.pts[2][1], "#ff6a4a", 2); }
  // top lanes
  for (const l of def.lanes) { p.disc(l.x, l.y, 5, "#10141c"); p.disc(l.x, l.y, 4, "#2a3042"); }
  for (const [x0, y0, x1, y1] of def.lanePosts) { p.line(x0, y0, x1, y1, th.rail2, 2); p.disc(x0, y0, 1.6, th.rail); p.disc(x1, y1, 1.6, th.rail); }
  // posts
  for (const po of def.posts) { p.disc(po.x, po.y, po.r + 1.5, th.rail2); p.disc(po.x, po.y, po.r - 0.5, th.rail); p.px(po.x - 1, po.y - 1, "#fff"); }
  // flipper pivots
  for (const f of FLIPPERS) { p.disc(f.x, f.y, f.r0 + 1.6, "#0a0b10"); p.disc(f.x, f.y, 3.4, th.gold); p.disc(f.x - 0.8, f.y - 0.8, 1.2, "#fff6c8"); }
  // star rollover inserts
  for (const s of def.stars) { p.disc(s.x, s.y, 5, "#0d1018"); p.disc(s.x, s.y, 4, "#1d2434"); star(p, s.x, s.y, "#3a4660", 1); }
  // inlane inserts
  for (const l of def.inlanes) { p.disc(l.x, l.y, 5, "#0d1018"); p.disc(l.x, l.y, 4, "#1d2434"); }
  // kickback arrows
  for (const k of def.kickbacks) { p.tri([k.x, k.y - 16], [k.x - 5, k.y - 7], [k.x + 5, k.y - 7], "#7a2c20"); }
  // spinners
  for (const sp of def.spinners) {
    p.rect(sp.x - sp.w / 2 - 3, sp.y - 6, sp.w + 6, 12, "rgba(0,0,0,.4)");
    p.line(sp.x - sp.w / 2 - 2, sp.y - 7, sp.x - sp.w / 2 - 2, sp.y + 7, th.rail2, 2.2); p.line(sp.x + sp.w / 2 + 2, sp.y - 7, sp.x + sp.w / 2 + 2, sp.y + 7, th.rail2, 2.2);
    p.text(sp.label, sp.x, sp.y + 10, th.gold, 1, "c");
  }
  // saucers
  for (const sc of def.saucers) {
    p.disc(sc.x, sc.y + 1.5, sc.r + 4, "rgba(0,0,0,.4)");
    p.disc(sc.x, sc.y, sc.r + 3, th.rail2); p.disc(sc.x, sc.y, sc.r + 1, th.rail); p.disc(sc.x, sc.y, sc.r - 1, "#05060a");
    p.disc(sc.x, sc.y + 2, sc.r - 3, "#000");
    p.text(sc.label, sc.x, sc.y + sc.r + 6, th.gold, 1, "c");
  }
  // ramp mouths
  for (const rp of def.ramps) {
    p.disc(rp.x, rp.y + 2, rp.r + 3, "rgba(0,0,0,.4)"); p.disc(rp.x, rp.y, rp.r + 1, "rgba(255,255,255,.12)"); p.ring(rp.x, rp.y, rp.r, th.gold, 1.4);
    p.tri([rp.x, rp.y - 8], [rp.x - 6, rp.y + 2], [rp.x + 6, rp.y + 2], th.gold);
    p.text(rp.label, rp.x, rp.y + rp.r + 4, th.gold, 1, "c");
  }
  // target backing
  for (const bk of def.banks) for (const t of bk.items) p.rect(t.x - 2, t.y - 2, t.w + 4, t.h + 4, "rgba(0,0,0,.4)");
  // upper flipper ledge
  const L = UPPER_LEDGE; paintRails(p, [L], th);
  // mover track
  const m = def.mover;
  p.rect(m.x0 - m.r, m.y - 1, m.x1 - m.x0 + m.r * 2, 2, "rgba(0,0,0,.35)");
  p.text(m.label, 104, m.y + 14, "rgba(255,255,255,.28)", 1, "c");
  // outlane / inlane captions
  p.text("OUT", 17, 984, "rgba(255,255,255,.4)", 1, "c"); p.text("OUT", mx(17), 984, "rgba(255,255,255,.4)", 1, "c");
}

export function buildBackground(def) {
  const [c, ctx] = mkCanvas(W * K, H * K), p = new Pix(ctx, K), th = def.theme, r = rng(def.id.length * 7919 + 13);
  gradient(p, [th.a, th.a, th.b, th.b, th.c], 0, H);
  themeScenery(p, def, r);
  paintCentre(p, th);
  // arch trim glow
  paintFixtures(p, def, baseChains(), baseSlings());
  // sleigh lock label above saucer
  return c;
}

// ramp overlay (drawn above the ball layer, translucent tube)
export function paintRamp(def) {
  const [c, ctx] = mkCanvas(W * K, H * K), p = new Pix(ctx, K), th = def.theme;
  for (const rp of def.ramps) {
    const pts = rp.path;
    ctx.globalAlpha = 0.4; p.poly(pts, "#000000", 10); ctx.globalAlpha = 1;
    p.poly(pts, th.kind === "ginger" ? "#f7d8c5" : th.kind === "express" ? "#46618f" : "#a7332f", 7.5);
    p.poly(pts, "rgba(255,255,255,.22)", 4);
    for (let i = 0; i < pts.length - 1; i += 2) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / L, dy = (y1 - y0) / L;
      if (i % 6) continue;
      p.tri([x0 + dx * 3, y0 + dy * 3], [x0 - dx * 2 - dy * 3, y0 - dy * 2 + dx * 3], [x0 - dx * 2 + dy * 3, y0 - dy * 2 - dx * 3], th.gold);
    }
    p.poly(pts.map(q => [q[0] - 4.4, q[1]]), th.rail2, 0.8);
    p.poly(pts.map(q => [q[0] + 4.4, q[1]]), th.rail2, 0.8);
  }
  return c;
}

// ---------- sprites (hi-res) ----------
export function ballSprite() {
  const R = 5 * K, S = Math.ceil(R * 2 + 4), C = S / 2;
  return raster(S, S, (x, y) => {
    const dx = (x + 0.5 - C) / R, dy = (y + 0.5 - C) / R, d = Math.hypot(dx, dy);
    if (d > 1) return null;
    const nz = Math.sqrt(Math.max(0, 1 - d * d));
    const diff = Math.max(0, -0.4 * dx - 0.55 * dy + 0.75 * nz);
    let c = mix([34, 40, 58], [200, 212, 236], Math.min(1, diff * 0.95));
    if (dy > 0.25 && dy < 0.55) c = mix(c, [150, 165, 200], 0.35); // horizon reflection band
    const spec = Math.pow(Math.max(0, -0.45 * dx - 0.6 * dy + 0.66 * nz), 28);
    c = mix(c, [255, 255, 255], Math.min(1, spec * 1.4));
    if (d > 0.9) c = mul(c, 0.55);
    return c;
  });
}
export function shadowSprite() {
  const w = 13 * K, h = 8 * K;
  return raster(w, h, (x, y) => { const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2), d = dx * dx + dy * dy; return d > 1 ? null : [0, 0, 0, Math.round(95 * (1 - d * 0.5))]; });
}

const BUMPER_COLS = {
  workshop: ["#d52b2b", "#2f6fe0", "#e0b04b"],
  express: ["#f2c14e", "#f2c14e", "#f2c14e", "#f2c14e"],
  ginger: ["#f06a8c", "#4fcf7a", "#ff9a4d", "#9d7bff"],
};
export function bumperSprites(def) {
  const th = def.theme, out = [], rail = rgb(th.rail2), glow = rgb(th.glow);
  def.bumpers.forEach((b, i) => {
    const cols = BUMPER_COLS[th.kind], base = rgb(b.rudolph ? "#e01818" : cols[i % cols.length]);
    const frames = [];
    for (let f = 0; f < 2; f++) {
      const hit = f === 1, R = b.r * K, S = Math.ceil((b.r * 2 + 10) * K), C = S / 2;
      frames.push(raster(S, S, (x, y) => {
        const dx = x + 0.5 - C, dy = y + 0.5 - C, d = Math.hypot(dx, dy);
        if (d > R + 3.5 * K) return null;
        if (d > R + 2.5 * K) return [0, 0, 0, 90];
        if (d > R + 0.7 * K) return hit ? [255, 255, 255] : mul(rail, 0.75 + 0.35 * Math.max(0, -(dx + dy) / (R * 2.5)));
        if (d > R - 0.1 * K) return [14, 16, 24];
        const u = dx / R, v = dy / R, nz = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        const l = Math.max(0, Math.min(1, -u * 0.4 - v * 0.55 + nz * 0.7));
        let c = hit ? mix([255, 240, 190], [255, 255, 255], l) : mix(mul(base, 0.45), mul(base, 1.45), l);
        if (d < R * 0.52) c = hit ? mix(glow, [255, 255, 255], l) : mix(mul(base, 0.55), mul(base, 1.2), l * 0.8); // cap
        if (Math.abs(d - R * 0.55) < 0.7) c = mul(c, 0.55);
        const sp = Math.pow(Math.max(0, -0.5 * u - 0.6 * v + 0.62 * nz), 22);
        return mix(c, [255, 255, 255], Math.min(1, sp * 1.3));
      }));
    }
    out.push(frames);
  });
  return out;
}

const FL_PAL = {
  workshop: { body: "#d52b2b", hi: "#ff8a78", lo: "#7d1717", tip: "#f6f1e6" },
  express: { body: "#7e8fb3", hi: "#d4e3ff", lo: "#3d4a6b", tip: "#f2c14e" },
  ginger: { body: "#f06a8c", hi: "#ffc7d6", lo: "#a8365a", tip: "#fff4f0" },
};
const FL_FRAMES = 13;
export function flipperSprites(def, spec = FLIPPERS[0]) {
  const pal = Object.fromEntries(Object.entries(FL_PAL[def.theme.kind]).map(([k, v]) => [k, rgb(v)]));
  const len = spec.len, r0 = spec.r0 === undefined ? 5 : spec.r0, r1 = spec.r1 === undefined ? 3.3 : spec.r1;
  const S = Math.ceil((2 * (len + r0) + 8) * K), C = S / 2, left = [];
  for (let i = 0; i < FL_FRAMES; i++) {
    const a = spec.rest + (spec.up - spec.rest) * (i / (FL_FRAMES - 1)), ax = Math.cos(a), ay = Math.sin(a);
    left.push(raster(S, S, (x, y) => {
      const vx = (x + 0.5 - C) / K, vy = (y + 0.5 - C) / K;
      const t = Math.max(0, Math.min(1, (vx * ax + vy * ay) / len));
      const rad = r0 + (r1 - r0) * t, qx = vx - ax * len * t, qy = vy - ay * len * t, d = Math.hypot(qx, qy) - rad;
      if (d > 0.4) return d < 1.3 ? [0, 0, 0, 70] : null; // soft contact shadow
      if (d > 0) return [0, 0, 0, 160];
      const side = -(qx * -ay + qy * ax) / rad; // +1 toward the top face
      let c;
      if (d > -0.55) c = [12, 13, 18];
      else if (side > 0.55) c = pal.hi;
      else if (side > 0.1) c = mix(pal.body, pal.hi, 0.35);
      else if (side < -0.55) c = pal.lo;
      else c = pal.body;
      if (t > 0.88 && d <= -0.55) c = pal.tip;
      if (t < 0.12 && d <= -0.55) c = mix(c, [255, 255, 255], 0.15);
      return c;
    }));
  }
  return { L: left, R: left.map(flipX), c: C, n: FL_FRAMES };
}

// Big foreground mascots for the table-select thumbnail: feet on (cx, baseY), drawn through a scaled transform.
export function drawMascots(p, def, t, baseY) {
  const c = p.c, k = p.k, kind = def.theme.kind;
  const at = (x, sc, feet, fn) => { c.save(); c.translate(x * k, baseY * k); c.scale(sc, sc); fn(0, -feet); c.restore(); };
  if (kind === "workshop") {
    at(48, 1.9, 12, (x, y) => elfA(p, x, y, t, 0.5));
    at(106, 1.7, 14, (x, y) => soldierA(p, x, y, t, 1.2));
    at(164, 1.55, 17, (x, y) => snowmanA(p, x, y, t, 1.7));
  } else if (kind === "express") {
    at(42, 2.0, 10, (x, y) => penguin(p, x, y, t, 0));
    at(116, 1.15, 12, (x, y) => locoA(p, x, y, t));
    at(176, 2.0, 10, (x, y) => penguin(p, x, y, t, 2.2));
  } else {
    at(46, 1.9, 9, (x, y) => cookieA(p, x, y, t, 0));
    at(106, 1.9, 9, (x, y) => cookieA(p, x, y, t, 1.6));
    at(166, 1.9, 9, (x, y) => cookieA(p, x, y, t, 3.2));
  }
}
