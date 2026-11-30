// Pixel-art helpers: crisp drawing on a low-resolution canvas, a 3x5 font, seeded RNG.
const G = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110",
  E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101",
  I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100",
  Q: "010101101111011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
  Y: "101101010010010", Z: "111001010100111",
  0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110",
  4: "101101111001001", 5: "111100110001110", 6: "011100111101111", 7: "111001010010010",
  8: "111101111101111", 9: "111101111001110",
  "!": "010010010000010", "-": "000000111000000", "+": "000010111010000", "x": "000101010101000",
  ".": "000000000000010", ":": "000010000010000", "'": "010010000000000", " ": "000000000000000",
};

export function mkCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.imageSmoothingEnabled = false;
  return [c, x];
}

export function textWidth(s, scale = 1) { return Math.max(0, s.length * 4 - 1) * scale; }

export class Pix {
  constructor(ctx) { this.c = ctx; ctx.imageSmoothingEnabled = false; }
  px(x, y, col) { this.c.fillStyle = col; this.c.fillRect(Math.round(x), Math.round(y), 1, 1); }
  rect(x, y, w, h, col) { this.c.fillStyle = col; this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  // Bresenham line with a square brush of thickness th
  line(x0, y0, x1, y1, col, th = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    const o = Math.floor(th / 2);
    this.c.fillStyle = col;
    for (let n = 0; n < 4000; n++) {
      this.c.fillRect(x0 - o, y0 - o, th, th);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  poly(pts, col, th = 1, closed = false) {
    for (let i = 0; i < pts.length - 1; i++) this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], col, th);
    if (closed) this.line(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1], col, th);
  }
  disc(cx, cy, r, col) {
    this.c.fillStyle = col;
    const R = r * r + r * 0.6;
    for (let y = -Math.floor(r); y <= Math.floor(r); y++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, R - y * y)));
      this.c.fillRect(Math.round(cx) - hw, Math.round(cy) + y, hw * 2 + 1, 1);
    }
  }
  ring(cx, cy, r, col) {
    this.c.fillStyle = col;
    const n = Math.max(12, Math.ceil(r * 8));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.c.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
    }
  }
  tri(a, b, c, col) {
    const minX = Math.floor(Math.min(a[0], b[0], c[0])), maxX = Math.ceil(Math.max(a[0], b[0], c[0]));
    const minY = Math.floor(Math.min(a[1], b[1], c[1])), maxY = Math.ceil(Math.max(a[1], b[1], c[1]));
    const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
    this.c.fillStyle = col;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const p = [x + 0.5, y + 0.5], d1 = s(p, a, b), d2 = s(p, b, c), d3 = s(p, c, a);
      const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
      if (!(neg && pos)) this.c.fillRect(x, y, 1, 1);
    }
  }
  text(str, x, y, col, scale = 1, align = "l") {
    str = String(str).toUpperCase();
    const w = textWidth(str, scale);
    if (align === "c") x -= Math.floor(w / 2); else if (align === "r") x -= w;
    this.c.fillStyle = col;
    for (let i = 0; i < str.length; i++) {
      const g = G[str[i]] || G[" "];
      for (let k = 0; k < 15; k++) if (g[k] === "1") {
        this.c.fillRect(Math.round(x) + ((k % 3) + i * 4) * scale, Math.round(y) + Math.floor(k / 3) * scale, scale, scale);
      }
    }
  }
  // 50% checker dither between two colours over a rectangle
  dither(x, y, w, h, colA, colB) {
    this.rect(x, y, w, h, colA);
    this.c.fillStyle = colB;
    for (let j = 0; j < h; j++) for (let i = (j + y) & 1; i < w; i += 2) this.c.fillRect(x + i, y + j, 1, 1);
  }
}

// Sprite from rows of characters + palette {char: css colour}; "." is transparent
export function sprite(rows, pal) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const [c, x] = mkCanvas(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < rows[j].length; i++) {
    const ch = rows[j][i];
    if (ch !== "." && pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); }
  }
  return c;
}

export function flipX(src) {
  const [c, x] = mkCanvas(src.width, src.height);
  x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
  return c;
}

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// Quantised lighting shade of a disc: returns palette index 0..n-1 (0 darkest)
export function discShade(dx, dy, r, n) {
  const nz = Math.sqrt(Math.max(0, 1 - (dx * dx + dy * dy) / (r * r)));
  const l = Math.max(0, Math.min(1, (-dx * 0.45 - dy * 0.6) / r * 0.7 + nz * 0.55 + 0.05));
  return Math.min(n - 1, Math.floor(l * n));
}
