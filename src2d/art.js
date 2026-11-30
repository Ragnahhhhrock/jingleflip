// Procedural pixel art: playfield backgrounds, bumper / flipper / ball sprites.
import { Pix, mkCanvas, sprite, flipX, rng, discShade } from "./pix.js";
import { W, H, H0, DY, FLIPPERS, MIRROR, UPPER, UPPER_L, UPPER_LEDGE } from "./tables.js";

const mx = x => MIRROR - x;

// ---------- small decor stamps (rect/disc based so they stay crisp) ----------
function tree(p, x, y, s = 1, snow = true) {
  const g1 = "#1f7a3a", g2 = "#2e9a4c", g3 = "#155a2a";
  p.rect(x - 1, y + 14 * s, 3, 4 * s, "#6b3f1f");
  for (let i = 0; i < 3; i++) {
    const w = (5 + i * 3) * s, yy = y + i * 4 * s;
    p.tri([x, yy - 2 * s], [x - w, yy + 6 * s], [x + w, yy + 6 * s], i % 2 ? g1 : g2);
    p.line(x - w, yy + 6 * s, x + w, yy + 6 * s, g3);
    if (snow) p.rect(x - 1, yy - 1 * s, 2, 1, "#ffffff");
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
  p.rect(x - 4, y - 8, 9, 1, "#222"); p.rect(x - 2, y - 12, 5, 4, "#222"); p.rect(x - 2, y - 9, 5, 1, "#d52b2b");
  p.px(x - 1, y - 5, "#111"); p.px(x + 1, y - 5, "#111"); p.px(x, y - 4, "#ff8a1f"); p.px(x + 1, y - 4, "#ff8a1f");
  p.rect(x - 4, y - 1, 9, 2, "#d52b2b"); p.px(x, y + 4, "#222"); p.px(x, y + 8, "#222");
}
function candyCane(p, x, y, h) {
  for (let i = 0; i < h; i++) p.rect(x, y + i, 3, 1, Math.floor(i / 2) % 2 ? "#ffffff" : "#d52b2b");
  p.rect(x + 3, y, 3, 1, "#d52b2b"); p.rect(x + 5, y + 1, 1, 2, "#ffffff");
}
function star(p, x, y, col) {
  p.rect(x, y - 2, 1, 5, col); p.rect(x - 2, y, 5, 1, col); p.px(x - 1, y - 1, col); p.px(x + 1, y - 1, col); p.px(x - 1, y + 1, col); p.px(x + 1, y + 1, col);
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
function cookie(p, x, y) { // gingerbread man
  const b = "#c47a3a", d = "#9a5a26";
  p.disc(x, y - 6, 3, b); p.rect(x - 5, y - 3, 11, 3, b); p.rect(x - 3, y, 7, 5, b); p.rect(x - 3, y + 5, 3, 4, b); p.rect(x + 1, y + 5, 3, 4, b);
  p.px(x - 1, y - 7, "#fff"); p.px(x + 1, y - 7, "#fff"); p.line(x - 1, y - 4, x + 1, y - 4, "#ff4d6d"); p.px(x, y + 1, "#ff4d6d"); p.px(x, y + 3, "#ff4d6d");
  p.rect(x - 5, y - 3, 11, 1, "#fff"); p.rect(x - 3, y + 8, 3, 1, d); p.rect(x + 1, y + 8, 3, 1, d);
}
function house(p, x, y) { // gingerbread house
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
  p.rect(x - 24, y + 4, 4, 4, "#d9dfec"); // cowcatcher
  for (const wx of [-14, -4, 12]) { p.disc(wx + x, y + 8, 4, "#101520"); p.disc(wx + x, y + 8, 2, "#b9c3d6"); }
  p.rect(x - 22, y + 6, 42, 1, "#d9dfec");
  p.disc(x - 15, y - 20, 3, "rgba(255,255,255,.7)"); p.disc(x - 9, y - 25, 4, "rgba(255,255,255,.5)");
}
function mountain(p, x, y, w, h, col, snow) {
  p.tri([x - w, y + h], [x, y], [x + w, y + h], col);
  p.tri([x - w * 0.28, y + h * 0.28], [x, y], [x + w * 0.28, y + h * 0.28], snow);
}

// ---------- background ----------
function bands(p, cols, y0, y1) {
  const n = cols.length, hh = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    p.rect(0, y0 + i * hh, W, Math.ceil(hh) + 1, cols[i]);
    if (i < n - 1) p.dither(0, y0 + (i + 1) * hh - 3, W, 6, cols[i], cols[i + 1]);
  }
}

function paintRails(p, chains, th) {
  for (const ch of chains) {
    const pts = ch.pts;
    const track = []; // sample along polyline at 1px
    let d = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L));
      for (let k = 0; k < n; k++) track.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, d + k]);
      d += L;
    }
    p.c.fillStyle = "rgba(0,0,0,.4)";
    for (const [x, y] of track) p.c.fillRect(Math.round(x) - 1, Math.round(y) - 1 + 2, 4, 3);
    for (const [x, y, dd] of track) {
      const col = th.kind === "express" ? (Math.floor(dd / 14) % 2 ? th.rail : "#cdd6e6") : (Math.floor(dd / 5) % 2 ? th.rail : th.rail2);
      p.c.fillStyle = col; p.c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    }
    p.c.fillStyle = "rgba(255,255,255,.55)";
    for (const [x, y] of track) p.c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 1, 1);
  }
}

function paintLights(p, def) {
  const th = def.theme;
  for (const l of def.lanes) {
    p.disc(l.x, l.y, 4, "#10141c"); p.disc(l.x, l.y, 3, "#2a3042");
  }
  for (const [x0, y0, x1, y1] of def.lanePosts) { p.line(x0, y0, x1, y1, th.rail2, 2); p.disc(x0, y0, 1.5, th.rail); }
}

function paintBase(def, chains, slings, plain = false) {
  const th = def.theme, [c, ctx] = mkCanvas(W, H0), p = new Pix(ctx), r = rng(def.id.length * 7919 + 13);
  // field gradient
  if (plain) p.rect(0, 0, W, 600, th.a); else bands(p, [th.a, th.a, th.b, th.b, th.b, th.c, th.c], 0, 600);
  p.rect(0, 600, W, 40, "#07080c");
  const kind = plain ? "none" : th.kind;

  if (kind === "workshop") {
    // quilted felt dots
    for (let y = 8; y < 600; y += 8) for (let x = ((y / 8) & 1) * 4; x < W; x += 8) p.px(x, y, "rgba(0,0,0,.18)");
    gear(p, 111, 217, 46, "#1f5238", 16); p.disc(111, 217, 30, "#1c4a34"); p.disc(111, 217, 10, "#1f5238");
    gear(p, 40, 520 - 120, 18, "#1f5238", 10); gear(p, 190, 440, 14, "#1f5238", 8);
    tree(p, 44, 96, 1); tree(p, 178, 94, 1);
    present(p, 60, 480, 12, 9, "#d52b2b", "#ffd34d"); present(p, 46, 487, 10, 8, "#3a7bd5", "#fff");
    present(p, 150, 482, 12, 9, "#ffd34d", "#d52b2b"); present(p, 163, 489, 9, 8, "#2e9a4c", "#fff");
    snowman(p, 190, 330); candyCane(p, 22, 360, 14);
    p.text("SANTA'S", 120, 48, def.theme.gold, 2, "c"); p.text("WORKSHOP", 120, 61, th.ink, 2, "c");
    p.text("JINGLE FLIP", 111, 358, "#265c41", 2, "c");
    for (let i = 0; i < 40; i++) star(p, Math.round(r() * 200 + 14), Math.round(r() * 560 + 20), "rgba(255,255,255,.07)");
  } else if (kind === "express") {
    for (let i = 0; i < 90; i++) { const x = Math.round(r() * 224 + 8), y = Math.round(r() * 540 + 20); p.px(x, y, i % 7 === 0 ? "#fff" : "rgba(210,225,255,.55)"); }
    star(p, 30, 80, "#fff2a8"); star(p, 196, 60, "#fff2a8");
    // moon
    p.disc(190, 82, 9, "#e9f2ff"); p.disc(194, 79, 8, th.b);
    mountain(p, 50, 410, 60, 60, "#1c3566", "#e8f1ff"); mountain(p, 170, 420, 50, 50, "#1c3566", "#e8f1ff");
    // railway track curve
    const trk = [];
    for (let t = 0; t <= 1; t += 0.01) trk.push([8 + t * 206, 300 + Math.sin(t * Math.PI) * -64 + t * 60]);
    for (let i = 0; i < trk.length; i += 3) { const [x, y] = trk[i]; p.rect(x - 1, y - 4, 2, 9, "#4a3624"); }
    p.poly(trk.map(q => [q[0], q[1] - 3]), "#9aa6bd", 1); p.poly(trk.map(q => [q[0], q[1] + 3]), "#9aa6bd", 1);
    loco(p, 111, 380);
    for (let y = 540; y < 600; y += 4) p.dither(0, y, W, 4, "#e8f1ff", "#cfe0f5");
    p.dither(0, 540, W, 6, th.c, "#e8f1ff");
    tree(p, 38, 500, 1); tree(p, 186, 498, 1);
    p.text("NORTH POLE", 120, 48, th.ink, 2, "c"); p.text("EXPRESS", 120, 61, th.gold, 2, "c");
  } else if (kind === "ginger") {
    // icing swirl dots + candy stripes
    for (let y = 8; y < 600; y += 6) for (let x = ((y / 6) & 1) * 3; x < W; x += 6) p.px(x, y, "rgba(255,255,255,.07)");
    for (let i = 0; i < 26; i++) gumdrop(p, Math.round(r() * 190 + 22), Math.round(r() * 440 + 80), ["#ff8aa8", "#7bd88f", "#ffb86b", "#b79bff"][i % 4]);
    house(p, 60, 470); house(p, 168, 478); cookie(p, 111, 396); cookie(p, 150, 380);
    candyCane(p, 20, 360, 16); candyCane(p, 196, 360, 16);
    p.text("GINGERBREAD", 120, 50, th.ink, 2, "c"); p.text("VILLAGE", 120, 64, th.gold, 2, "c");
    for (let x = 0; x < W; x += 12) { p.disc(x + 6, 4, 5, "#fff4f0"); p.disc(x + 6, 598, 4, "#fff4f0"); }
  }

  // plunger lane
  p.rect(215, 130, 17, 470, "#0b0d14");
  for (let y = 560; y > 330; y -= 24) { p.tri([223, y - 8], [218, y], [228, y], th.gold); }
  p.rect(216, 612, 16, 28, "#14161d");
  p.text("PULL", 224, 622, th.gold, 1, "c");
  if (plain) { paintRails(p, chains.filter(c => c.id === "outer" || c.id === "lane"), th); return c; }
  // slings (static body; kicking face gets drawn dynamically)
  for (const s of slings) {
    p.tri(s.pts[0], s.pts[1], s.pts[2], "#7d1717");
  }
  paintRails(p, chains, th);
  for (const s of slings) {
    p.poly(s.pts, th.rail2, 2, true);
    p.line(s.pts[0][0], s.pts[0][1], s.pts[2][0], s.pts[2][1], "#ff6a4a", 2);
  }
  paintLights(p, def);
  for (const po of def.posts) { p.disc(po.x, po.y, po.r + 1.5, th.rail2); p.disc(po.x, po.y, po.r - 0.5, th.rail); p.px(po.x - 1, po.y - 1, "#fff"); }

  // flipper pivots
  for (const f of FLIPPERS) { p.disc(f.x, f.y, 6, "#0a0b10"); p.disc(f.x, f.y, 3, th.gold); }

  // inlane / outlane arrows
  for (const sx of [0, 1]) {
    const ox = sx ? mx(17) : 17, ix = sx ? mx(36) : 36;
    p.tri([ox, 470], [ox - 4, 478], [ox + 4, 478], th.gold);
    p.tri([ix, 480], [ix - 4, 488], [ix + 4, 488], th.glow);
    p.tri([ix, 492], [ix - 4, 500], [ix + 4, 500], th.glow);
  }
  p.text("OUT", 17, 504, "rgba(255,255,255,.4)", 1, "c"); p.text("OUT", mx(17), 504, "rgba(255,255,255,.4)", 1, "c");

  // table-specific fixtures (static parts)
  // spinner base
  const sp = def.spinner;
  p.rect(sp.x - sp.w / 2 - 2, sp.y - 6, sp.w + 4, 12, "rgba(0,0,0,.35)");
  p.line(sp.x - sp.w / 2 - 2, sp.y - 6, sp.x - sp.w / 2 - 2, sp.y + 6, th.rail2, 2); p.line(sp.x + sp.w / 2 + 2, sp.y - 6, sp.x + sp.w / 2 + 2, sp.y + 6, th.rail2, 2);
  p.text(sp.label, sp.x, sp.y + 9, th.gold, 1, "c");
  // scoop hole
  const sc = def.scoop0;
  p.disc(sc.x, sc.y, sc.r + 3, th.rail2); p.disc(sc.x, sc.y, sc.r + 1, th.rail); p.disc(sc.x, sc.y, sc.r - 1, "#05060a");
  p.text(sc.label, sc.x, sc.y + sc.r + 6, th.gold, 1, "c");
  // ramp mouth marker
  const rp = def.ramp;
  p.disc(rp.x, rp.y, rp.r + 2, "rgba(0,0,0,.35)");
  p.text(rp.label, rp.x, rp.y + rp.r + 5, th.gold, 1, "c");
  // drop target backing
  const tg = def.targets;
  for (const t of tg.items) p.rect(t.x - 1, t.y - 1, t.w + 2, t.h + 2, "rgba(0,0,0,.35)");
  // kickback arrow
  p.tri([def.kickback.x, 548], [def.kickback.x - 4, 556], [def.kickback.x + 4, 556], "#ff6a4a");
  return c;
}

// ramp overlay (drawn above the ball layer, semi-transparent tube)
export function paintRamp(def) {
  const [c, ctx] = mkCanvas(W, H), p = new Pix(ctx), th = def.theme, pts = def.ramp.path;
  ctx.globalAlpha = 0.5;
  p.poly(pts, "#000000", 14);
  ctx.globalAlpha = 1;
  p.poly(pts, th.kind === "ginger" ? "#f7d8c5" : th.kind === "express" ? "#46618f" : "#a7332f", 11);
  p.poly(pts, "rgba(255,255,255,.18)", 7);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / 12);
    const dx = (x1 - x0) / L, dy = (y1 - y0) / L;
    for (let k = 1; k <= n; k++) {
      const x = x0 + dx * k * 12, y = y0 + dy * k * 12;
      p.tri([x + dx * 3, y + dy * 3], [x - dx * 2 - dy * 3, y - dy * 2 + dx * 3], [x - dx * 2 + dy * 3, y - dy * 2 - dx * 3], th.gold);
    }
  }
  p.poly(pts.map(q => [q[0] - 6, q[1]]), th.rail2, 1);
  p.poly(pts.map(q => [q[0] + 6, q[1]]), th.rail2, 1);
  return c;
}

// ---------- sprites ----------
export function ballSprite() {
  const n = 11, [c, ctx] = mkCanvas(n, n);
  const tones = ["#1d2230", "#3b4458", "#6b7792", "#a5b1c9", "#d6deee", "#f6f9ff"];
  const r = 5;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x - 5, dy = y - 5;
    if (dx * dx + dy * dy > r * r + 1.2) continue;
    ctx.fillStyle = dx * dx + dy * dy > (r - 0.9) * (r - 0.9) + 1 && dy + dx * 0.3 > 2 ? tones[0] : tones[discShade(dx, dy, r + 0.5, tones.length)];
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.fillStyle = "#fff"; ctx.fillRect(3, 2, 2, 1); ctx.fillRect(3, 3, 1, 1);
  return c;
}

export function shadowSprite() {
  const [c, ctx] = mkCanvas(11, 7);
  ctx.fillStyle = "rgba(0,0,0,.38)";
  ctx.fillRect(2, 0, 7, 1); ctx.fillRect(1, 1, 9, 1); ctx.fillRect(0, 2, 11, 3); ctx.fillRect(1, 5, 9, 1); ctx.fillRect(2, 6, 7, 1);
  return c;
}

const BUMPER_COLS = {
  workshop: ["#d52b2b", "#2f6fe0", "#e0b04b"],
  express: ["#f2c14e", "#f2c14e", "#f2c14e", "#f2c14e"],
  ginger: ["#f06a8c", "#4fcf7a", "#ff9a4d", "#9d7bff"],
};
function shadeCol(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function bumperSprites(def) {
  const th = def.theme, out = [];
  def.bumpers.forEach((b, i) => {
    const cols = BUMPER_COLS[th.kind], base = b.rudolph ? "#e01818" : cols[i % cols.length];
    const frames = [];
    for (let f = 0; f < 2; f++) {
      const size = Math.ceil(b.r * 2 + 8), cx = size / 2, [c, ctx] = mkCanvas(size, size), p = new Pix(ctx);
      const hit = f === 1;
      p.disc(cx, cx, b.r + 3, "rgba(0,0,0,.45)");
      p.disc(cx, cx, b.r + 2, hit ? "#ffffff" : th.rail2);
      p.disc(cx, cx, b.r + 0.5, "#10131c");
      const tones = [0.45, 0.7, 1, 1.25, 1.55].map(k => shadeCol(base, k));
      for (let y = -b.r; y <= b.r; y++) for (let x = -b.r; x <= b.r; x++) {
        if (x * x + y * y > b.r * b.r - 1) continue;
        const t = tones[discShade(x, y, b.r, tones.length)];
        ctx.fillStyle = hit ? "#fff7d6" : t; ctx.fillRect(Math.round(cx + x - 0.5), Math.round(cx + y - 0.5), 1, 1);
      }
      p.disc(cx, cx, Math.max(2, b.r * 0.45), hit ? th.glow : shadeCol(base, 0.6));
      p.disc(cx - 0.5, cx - 0.5, Math.max(1, b.r * 0.3), hit ? "#ffffff" : shadeCol(base, 1.5));
      p.px(cx - b.r * 0.45, cx - b.r * 0.55, "#fff");
      if (th.kind === "workshop") { p.rect(cx - 1, cx - b.r - 2, 3, 2, th.gold); }
      if (th.kind === "ginger") for (let k = 0; k < 6; k++) p.px(cx + Math.cos(k * 1.2) * b.r * 0.7, cx + Math.sin(k * 1.2) * b.r * 0.7, "rgba(255,255,255,.7)");
      frames.push(c);
    }
    out.push(frames);
  });
  return out;
}

const FL_FRAMES = 13, FL_SIZE = 90, FL_C = 45;
export function flipperSprites(def, spec = FLIPPERS[0]) {
  const th = def.theme, pal = {
    workshop: { body: "#d52b2b", hi: "#ff7a6a", lo: "#7d1717", tip: "#f6f1e6" },
    express: { body: "#7e8fb3", hi: "#cfe0ff", lo: "#3d4a6b", tip: "#f2c14e" },
    ginger: { body: "#f06a8c", hi: "#ffc2d1", lo: "#a8365a", tip: "#fff4f0" },
  }[th.kind];
  const L = spec, len = L.len, r0 = spec === FLIPPERS[0] ? 5.2 : 4.6, r1 = spec === FLIPPERS[0] ? 3.3 : 3, left = [];
  for (let i = 0; i < FL_FRAMES; i++) {
    const a = L.rest + (L.up - L.rest) * (i / (FL_FRAMES - 1)), ax = Math.cos(a), ay = Math.sin(a);
    const [c, ctx] = mkCanvas(FL_SIZE, FL_SIZE);
    for (let y = 0; y < FL_SIZE; y++) for (let x = 0; x < FL_SIZE; x++) {
      const vx = x + 0.5 - FL_C, vy = y + 0.5 - FL_C;
      const t = Math.max(0, Math.min(1, (vx * ax + vy * ay) / len));
      const rad = r0 + (r1 - r0) * t, qx = vx - ax * len * t, qy = vy - ay * len * t, d = Math.hypot(qx, qy) - rad;
      if (d > 0) continue;
      const side = -(qx * -ay + qy * ax); // + toward the "top" face of the bat
      let col = pal.body;
      if (d > -1) col = "#0c0d12";
      else if (side > rad * 0.35) col = pal.hi;
      else if (side < -rad * 0.4) col = pal.lo;
      if (t > 0.86 && d <= -1) col = pal.tip;
      ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
    }
    left.push(c);
  }
  return { L: left, R: left.map(flipX), c: FL_C, n: FL_FRAMES };
}

// ---- centrepiece: Santa on his sleigh behind Rudolph and the team ----
function reindeer(p, x, y, rudolph, phase) {
  const br = "#8a5a2b", hi = "#b07a43", lo = "#5e3b1b", ant = "#e8d6a0";
  // legs (galloping, alternating)
  const o = phase ? 2 : 0;
  p.rect(x + 1 + o, y + 11, 2, 6, lo); p.rect(x + 4 - o, y + 11, 2, 6, br);
  p.rect(x + 11 - o, y + 11, 2, 6, lo); p.rect(x + 14 + o, y + 11, 2, 6, br);
  p.rect(x + 1 + o, y + 16, 3, 1, "#222"); p.rect(x + 14 + o, y + 16, 3, 1, "#222");
  p.rect(x, y + 3, 17, 9, br); p.rect(x, y + 3, 17, 2, hi); p.rect(x + 2, y + 10, 13, 2, "#d9c19a");
  p.rect(x + 16, y + 3, 2, 3, "#fff"); // tail
  p.rect(x - 2, y - 2, 4, 8, br); p.rect(x - 2, y - 2, 1, 7, hi); // neck
  p.rect(x - 8, y - 4, 8, 5, br); p.rect(x - 8, y - 4, 8, 1, hi); p.rect(x - 9, y - 2, 3, 3, "#d9c19a"); // head + snout
  p.px(x - 5, y - 3, "#111"); p.rect(x - 1, y - 6, 2, 3, br); // eye, ear
  p.line(x - 3, y - 5, x - 4, y - 10, ant, 1); p.line(x - 4, y - 8, x - 7, y - 11, ant, 1); p.line(x - 3, y - 7, x, y - 11, ant, 1); p.line(x - 4, y - 10, x - 2, y - 13, ant, 1);
  p.rect(x + 3, y + 3, 2, 9, "#d52b2b"); p.rect(x + 10, y + 3, 1, 9, "#e0b04b"); // harness
  p.px(x + 4, y + 12, "#ffd34d"); p.px(x + 11, y + 12, "#ffd34d");
  if (rudolph) { p.disc(x - 10, y - 1, 3, "#d11"); p.px(x - 11, y - 2, "#ff9a9a"); }
}

function sleigh(p, x, y) {
  // runner
  p.line(x - 2, y + 22, x + 52, y + 22, "#d9b44a", 2); p.line(x - 2, y + 22, x - 6, y + 14, "#d9b44a", 2); p.disc(x - 7, y + 12, 2, "#d9b44a");
  p.rect(x + 6, y + 17, 2, 6, "#8a6a1f"); p.rect(x + 36, y + 17, 2, 6, "#8a6a1f");
  // body
  p.rect(x, y + 8, 50, 11, "#c0262d"); p.rect(x, y + 8, 50, 2, "#e24a4a"); p.rect(x, y + 17, 50, 2, "#7d1717");
  p.rect(x - 2, y + 4, 6, 12, "#c0262d"); p.rect(x - 2, y + 4, 6, 2, "#e24a4a");
  p.rect(x + 2, y + 12, 46, 1, "#e0b04b");
  p.rect(x, y + 8, 50, 1, "#fff");
  // sack of gifts
  p.disc(x + 40, y + 3, 9, "#7a4a1f"); p.rect(x + 31, y + 3, 18, 6, "#7a4a1f"); p.rect(x + 36, y - 6, 8, 3, "#5e3a14");
  p.rect(x + 33, y - 3, 6, 5, "#2e9a4c"); p.rect(x + 35, y - 3, 1, 5, "#ffd34d");
  p.rect(x + 40, y - 5, 6, 6, "#3a7bd5"); p.rect(x + 42, y - 5, 1, 6, "#fff");
  // Santa
  const sx = x + 16, sy = y + 2;
  p.rect(sx - 6, sy - 2, 13, 11, "#d52b2b"); p.rect(sx - 6, sy + 4, 13, 2, "#111"); p.rect(sx - 1, sy + 4, 3, 2, "#ffd34d");
  p.rect(sx - 6, sy - 2, 2, 11, "#fff"); p.rect(sx + 5, sy - 2, 2, 11, "#fff");
  p.disc(sx, sy - 8, 5, "#f2c19a"); p.rect(sx - 5, sy - 7, 11, 6, "#fff"); p.rect(sx - 3, sy - 9, 7, 2, "#f2c19a");
  p.px(sx - 2, sy - 10, "#111"); p.px(sx + 2, sy - 10, "#111"); p.px(sx, sy - 8, "#e07a7a");
  p.tri([sx - 5, sy - 11], [sx + 6, sy - 11], [sx + 7, sy - 22], "#d52b2b"); p.rect(sx - 6, sy - 13, 13, 3, "#fff"); p.disc(sx + 8, sy - 23, 2.5, "#fff");
  // reins
  p.line(sx - 8, sy + 1, x - 2, y + 8, "#e0b04b", 1);
}

function paintCentre(def) {
  const [c, ctx] = mkCanvas(W, H), p = new Pix(ctx), th = def.theme;
  // twinkle trail behind the sleigh
  const r = rng(99);
  for (let i = 0; i < 26; i++) star(p, Math.round(150 + r() * 60), Math.round(230 + r() * 70), i % 3 ? "rgba(255,240,170,.35)" : "rgba(255,255,255,.7)");
  // cloud banks
  for (const [cx, cy, rr] of [[40, 300, 10], [60, 296, 14], [84, 302, 10], [140, 318, 12], [165, 322, 10], [112, 330, 9]]) p.disc(cx, cy, rr, "rgba(255,255,255,.10)");
  // team: Rudolph then the reindeer, lines to the sleigh
  const team = [[34, 246], [60, 251], [86, 256], [112, 261]];
  p.poly([[40, 254], [66, 259], [92, 264], [118, 269], [136, 273]], "#e0b04b", 1);
  team.forEach(([x, y], i) => reindeer(p, x, y, i === 0, i & 1));
  sleigh(p, 136, 262);
  return c;
}

export function buildBackground(def0, chains0, slings0, def) {
  const orig = paintBase(def0, chains0, slings0);
  const [c, ctx] = mkCanvas(W, H), p = new Pix(ctx);
  // top (arch + lanes), tiled filler for the extra height, then the original lower field
  ctx.drawImage(orig, 0, 0, W, 152, 0, 0, W, 152);
  const plain = paintBase(def0, chains0, slings0, true);
  for (let y = 0; y < DY; y += 24) ctx.drawImage(plain, 0, 180, W, Math.min(24, DY - y), 0, 152 + y, W, Math.min(24, DY - y));
  ctx.drawImage(orig, 0, 152, W, H0 - 152, 0, 152 + DY, W, H0 - 152);
  const th = def.theme;
  for (let y = 200; y < 420; y += 26) p.tri([223, y - 8], [218, y], [228, y], th.gold);
  // centrepiece art
  const centre = paintCentre(def);
  if (def.flip) ctx.drawImage(flipX(centre), 0, 0); else ctx.drawImage(centre, 0, 0);
  // sleigh lock hole + label
  const sc = def.scoops[1];
  p.disc(sc.x, sc.y, sc.r + 2, th.rail2); p.disc(sc.x, sc.y, sc.r, "#05060a"); p.text("LOCK", sc.x, sc.y + sc.r + 4, th.gold, 1, "c");
  // upper flipper ledge + pivot
  const [ledge] = [UPPER_LEDGE];
  const steps = Math.ceil(Math.hypot(ledge.pts[1][0] - ledge.pts[0][0], ledge.pts[1][1] - ledge.pts[0][1]));
  p.c.fillStyle = "rgba(0,0,0,.4)";
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, x = ledge.pts[0][0] + (ledge.pts[1][0] - ledge.pts[0][0]) * t, y = ledge.pts[0][1] + (ledge.pts[1][1] - ledge.pts[0][1]) * t;
    p.c.fillRect(Math.round(x) - 1, Math.round(y) + 1, 4, 3);
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, x = ledge.pts[0][0] + (ledge.pts[1][0] - ledge.pts[0][0]) * t, y = ledge.pts[0][1] + (ledge.pts[1][1] - ledge.pts[0][1]) * t;
    p.c.fillStyle = Math.floor(i / 5) % 2 ? th.rail : th.rail2; p.c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
  }
  p.disc(UPPER.x, UPPER.y, 6, "#0a0b10"); p.disc(UPPER.x, UPPER.y, 3, th.gold);
  return c;
}
