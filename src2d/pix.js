// Pixel-art helpers. Pix works in logical units but rasterises at k hi-res pixels per unit,
// so shapes stay crisp-edged (pixel art) yet finer than the old 1-unit blocks.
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
  "&": "010101010101011", "*": "101010111010101",
};

export function mkCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  const x = c.getContext("2d");
  x.imageSmoothingEnabled = false;
  return [c, x];
}

export function textWidth(s, scale = 1) { return Math.max(0, s.length * 4 - 1) * scale; }

export class Pix {
  constructor(ctx, k = 1) { this.c = ctx; this.k = k; ctx.imageSmoothingEnabled = false; }
  px(x, y, col) { const k = this.k; this.c.fillStyle = col; this.c.fillRect(Math.round(x * k), Math.round(y * k), k, k); }
  dot(x, y, col) { const k = this.k; this.c.fillStyle = col; this.c.fillRect(Math.round(x * k), Math.round(y * k), 1, 1); }
  rect(x, y, w, h, col) { const k = this.k; this.c.fillStyle = col; this.c.fillRect(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); }
  line(x0, y0, x1, y1, col, th = 1) {
    const k = this.k;
    x0 = Math.round(x0 * k); y0 = Math.round(y0 * k); x1 = Math.round(x1 * k); y1 = Math.round(y1 * k);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    const t = Math.max(1, Math.round(th * k)), o = Math.floor(t / 2);
    this.c.fillStyle = col;
    for (let n = 0; n < 40000; n++) {
      this.c.fillRect(x0 - o, y0 - o, t, t);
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
    const k = this.k, R = r * k, X = cx * k, Y = cy * k;
    this.c.fillStyle = col;
    const ri = Math.floor(R);
    for (let y = -ri; y <= ri; y++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, R * R - y * y)));
      this.c.fillRect(Math.round(X) - hw, Math.round(Y) + y, hw * 2 + 1, 1);
    }
  }
  ring(cx, cy, r, col, th = 1) {
    const k = this.k, R = r * k, X = cx * k, Y = cy * k, t = Math.max(1, Math.round(th * k));
    this.c.fillStyle = col;
    const n = Math.max(24, Math.ceil(R * 6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.c.fillRect(Math.round(X + Math.cos(a) * R - t / 2), Math.round(Y + Math.sin(a) * R - t / 2), t, t);
    }
  }
  tri(a, b, c, col) {
    const k = this.k, A = [a[0] * k, a[1] * k], B = [b[0] * k, b[1] * k], C = [c[0] * k, c[1] * k];
    const minX = Math.floor(Math.min(A[0], B[0], C[0])), maxX = Math.ceil(Math.max(A[0], B[0], C[0]));
    const minY = Math.floor(Math.min(A[1], B[1], C[1])), maxY = Math.ceil(Math.max(A[1], B[1], C[1]));
    const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
    this.c.fillStyle = col;
    for (let y = minY; y <= maxY; y++) {
      let x0 = -1, x1 = -2;
      for (let x = minX; x <= maxX; x++) {
        const p = [x + 0.5, y + 0.5], d1 = s(p, A, B), d2 = s(p, B, C), d3 = s(p, C, A);
        const inside = !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
        if (inside) { if (x0 < 0) x0 = x; x1 = x; }
      }
      if (x0 >= 0) this.c.fillRect(x0, y, x1 - x0 + 1, 1);
    }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  text(str, x, y, col, scale = 1, align = "l") {
    str = String(str).toUpperCase();
    const k = this.k, w = textWidth(str, scale);
    if (align === "c") x -= w / 2; else if (align === "r") x -= w;
    const u = Math.max(1, Math.round(scale * k));
    this.c.fillStyle = col;
    for (let i = 0; i < str.length; i++) {
      const g = G[str[i]] || G[" "];
      for (let q = 0; q < 15; q++) if (g[q] === "1") {
        this.c.fillRect(Math.round(x * k) + ((q % 3) + i * 4) * u, Math.round(y * k) + Math.floor(q / 3) * u, u, u);
      }
    }
  }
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

// Quantised lighting of a disc/sphere: palette index 0..n-1 (0 darkest); light from top-left
export function discShade(dx, dy, r, n) {
  const nz = Math.sqrt(Math.max(0, 1 - (dx * dx + dy * dy) / (r * r)));
  const l = Math.max(0, Math.min(1, (-dx * 0.45 - dy * 0.6) / r * 0.7 + nz * 0.55 + 0.05));
  return Math.min(n - 1, Math.floor(l * n));
}

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
