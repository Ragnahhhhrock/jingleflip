// Table definitions. Logical units, y down. Table is W x H; art is rasterised at K px per unit.
export const W = 224, H = 1160, K = 3;
export const MIRROR = 208;                 // playfield mirror: x' = 208 - x  (playfield spans x 8..200)
export const YF = 1040;                    // lower flipper pivot line
export const LANE_X = 211;                 // plunger lane centre
export const LANE_FLOOR = H - 28;
export const LANE_REST_Y = LANE_FLOOR - 6;
export const DRAIN_Y = H - 48;
export const BALL_R = 5;
export const mx = x => MIRROR - x;

const D = Math.PI / 180;
export const FLIPPERS = [
  { side: "L", x: 54, y: YF, len: 44, r0: 6.2, r1: 3.9, rest: 27 * D, up: -32 * D },
  { side: "R", x: mx(54), y: YF, len: 44, r0: 6.2, r1: 3.9, rest: Math.PI - 27 * D, up: Math.PI + 32 * D },
  { side: "R", upper: true, x: 178, y: 846, len: 34, r0: 5, r1: 3.3, rest: Math.PI - 28 * D, up: Math.PI + 30 * D },
];
// left-handed spec used to cut the upper flipper's sprite frames
export const UPPER_L = { len: 34, r0: 5, r1: 3.3, rest: 28 * D, up: -30 * D };
export const UPPER_LEDGE = { id: "ledge", pts: [[200, 810], [180, 841]] };

export function baseChains() {
  const arch = [];
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI + (i / 36) * Math.PI;
    arch.push([115 + 107 * Math.cos(a), 140 + 107 * Math.sin(a)]);
  }
  return [
    { id: "outer", pts: [[8, H], [8, 140], ...arch, [222, 140], [222, H]] },
    { id: "lane", pts: [[200, H], [200, 150]] },
    { id: "laneFloor", pts: [[200, LANE_FLOOR], [222, LANE_FLOOR]] },
    { id: "divL", pts: [[26, YF - 112], [26, YF - 34], [54, YF]] },
    { id: "divR", pts: [[mx(26), YF - 112], [mx(26), YF - 34], [mx(54), YF]] },
    { id: "deflL", pts: [[16, 104], [50, 140]] },
    // inlane-feeding guides in the lower mid field
    { id: "guideL", pts: [[8, YF - 190], [24, YF - 158]] },
    { id: "guideR", pts: [[200, YF - 190], [mx(24), YF - 158]] },
  ];
}

export function baseSlings() {
  const L = { pts: [[44, YF - 104], [44, YF - 52], [66, YF - 42]], face: [0, 2] };
  const R = { pts: [[mx(44), YF - 104], [mx(44), YF - 52], [mx(66), YF - 42]], face: [0, 2] };
  return [L, R];
}

const lanesTop = () => [{ x: 68, y: 92 }, { x: 104, y: 92 }, { x: 140, y: 92 }];
const lanePosts = () => [[86, 74, 86, 104], [122, 74, 122, 104]];
const posts = () => [
  { x: 26, y: YF - 112, r: 3 }, { x: mx(26), y: YF - 112, r: 3 },
  { x: 64, y: 928, r: 4 }, { x: mx(64), y: 928, r: 4 },
  { x: 24, y: YF - 158, r: 2.5 }, { x: mx(24), y: YF - 158, r: 2.5 },
];
// Catmull-Rom smoothing of a control polyline
export function smooth(pts, per = 8) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(a => 0.5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const rampPaths = {
  L: [[70, 900], [34, 790], [22, 640], [20, 460], [26, 300], [52, 150]],
  R: [[138, 900], [174, 790], [186, 640], [188, 460], [182, 300], [156, 150]],
};
const ramps = (a, b) => [
  { id: 0, x: 70, y: 900, r: 12, ox: 52, oy: 152, vx: 8, vy: 6, time: 1.25, label: a, path: smooth(rampPaths.L) },
  { id: 1, x: 138, y: 900, r: 12, ox: 156, oy: 152, vx: -8, vy: 6, time: 1.25, label: b, path: smooth(rampPaths.R) },
];
const common = () => ({
  lanes: lanesTop(), lanePosts: lanePosts(), posts: posts(),
  inlanes: [{ x: 35, y: YF - 70 }, { x: mx(35), y: YF - 70 }],
  kickbacks: [{ x: 17, y: YF - 20, side: "L" }, { x: mx(17), y: YF - 20, side: "R" }],
  // centrepiece: Santa's sleigh with the reindeer team led by Rudolph
  centre: { y: 330 },
  // kinetic centrepiece: spinning whirligig (ball hits speed it up, fast spin pays jackpots)
  whirl: { x: 104, y: 424, len: 13 },
  // Christmas-tree light meter in the lower field (lights up as shots score; full tree = award)
  tree: { x: 104, y: 950 },
});
const centreBumpers = () => [
  { x: 36, y: 311, r: 8, rudolph: true },
  { x: 80, y: 324, r: 6 }, { x: 106, y: 329, r: 6 }, { x: 132, y: 334, r: 6 },
];
const sleighSaucer = () => ({ x: 172, y: 368, r: 9, kind: "sleigh", label: "LOCK" });

export const TABLES = [
  {
    id: "workshop", name: "Santa's Workshop",
    blurb: "Toy-bench classic: Rudolph's nose, two ramps, elf targets and a mystery saucer",
    theme: { kind: "workshop", a: "#1f5238", b: "#1a4430", c: "#10281d", rail: "#d52b2b", rail2: "#f6f1e6", gold: "#e8b84a", glow: "#ffd36b", ink: "#f6f1e6" },
    ...common(),
    bumpers: [
      { x: 66, y: 196, r: 12 }, { x: 142, y: 196, r: 12 }, { x: 104, y: 236, r: 12 },
      ...centreBumpers(),
      { x: 78, y: 556, r: 10 }, { x: 130, y: 556, r: 10 }, { x: 104, y: 508, r: 9 },
      { x: 62, y: 780, r: 10 }, { x: 146, y: 780, r: 10 }, { x: 104, y: 828, r: 9 },
    ],
    saucers: [{ x: 104, y: 160, r: 9, kind: "chimney", label: "CHIMNEY" }, sleighSaucer(), { x: 104, y: 650, r: 9, kind: "mystery", label: "MYSTERY" }],
    banks: [
      { drop: true, letters: "ELF", items: [{ x: 30, y: 470, w: 11, h: 14 }, { x: 30, y: 487, w: 11, h: 14 }, { x: 30, y: 504, w: 11, h: 14 }] },
      { drop: false, letters: "JOY", items: [{ x: 167, y: 470, w: 11, h: 14 }, { x: 167, y: 487, w: 11, h: 14 }, { x: 167, y: 504, w: 11, h: 14 }] },
    ],
    spinners: [{ x: 50, y: 604, w: 26, label: "TOYS" }, { x: 158, y: 604, w: 26, label: "ELVES" }],
    ramps: ramps("SLEIGH RAMP", "NORTH ORBIT"),
    stars: [{ x: 104, y: 462 }, { x: 54, y: 520 }, { x: 154, y: 520 }, { x: 62, y: 700 }, { x: 146, y: 700 }, { x: 104, y: 790 }, { x: 104, y: 868 }],
    mover: { x0: 46, x1: 162, y: 722, r: 8, period: 7, kind: "soldier", label: "NUTCRACKER" },
    missions: [
      { name: "Wrap the Presents", kind: "bumper", goal: 12, reward: 100000 },
      { name: "Feed the Reindeer", kind: "lane", goal: 6, reward: 150000 },
      { name: "Fix the Toy Line", kind: "spinner", goal: 30, reward: 200000 },
      { name: "Sleigh Run", kind: "ramp", goal: 4, reward: 250000 },
      { name: "Elf Patrol", kind: "target", goal: 6, reward: 200000 },
      { name: "Star Chain", kind: "star", goal: 7, reward: 300000 },
    ],
  },
  {
    id: "express", name: "North Pole Express",
    blurb: "Night train on the snowy line: diamond bumpers, loop ramps and a runaway train",
    theme: { kind: "express", a: "#1a2f5c", b: "#132547", c: "#0a1329", rail: "#bcc7da", rail2: "#7e8aa3", gold: "#f4c552", glow: "#8fd6ff", ink: "#e8f1ff" },
    ...common(),
    bumpers: [
      { x: 104, y: 192, r: 11 }, { x: 68, y: 226, r: 11 }, { x: 140, y: 226, r: 11 }, { x: 104, y: 260, r: 11 },
      ...centreBumpers(),
      { x: 76, y: 566, r: 10 }, { x: 132, y: 566, r: 10 }, { x: 104, y: 520, r: 9 },
      { x: 62, y: 786, r: 10 }, { x: 146, y: 786, r: 10 }, { x: 104, y: 832, r: 9 },
    ],
    saucers: [{ x: 56, y: 160, r: 9, kind: "chimney", label: "WATER TOWER" }, sleighSaucer(), { x: 104, y: 640, r: 9, kind: "mystery", label: "DEPOT" }],
    banks: [
      { drop: true, letters: "NOEL", items: [{ x: 167, y: 466, w: 11, h: 13 }, { x: 167, y: 481, w: 11, h: 13 }, { x: 167, y: 496, w: 11, h: 13 }, { x: 167, y: 511, w: 11, h: 13 }] },
      { drop: false, letters: "TRN", items: [{ x: 30, y: 470, w: 11, h: 14 }, { x: 30, y: 487, w: 11, h: 14 }, { x: 30, y: 504, w: 11, h: 14 }] },
    ],
    spinners: [{ x: 52, y: 596, w: 26, label: "WHEEL" }, { x: 156, y: 596, w: 26, label: "SIGNAL" }],
    ramps: ramps("TUNNEL", "LOOP LINE"),
    stars: [{ x: 104, y: 456 }, { x: 52, y: 556 }, { x: 156, y: 556 }, { x: 62, y: 706 }, { x: 146, y: 706 }, { x: 104, y: 800 }, { x: 104, y: 872 }],
    mover: { x0: 46, x1: 162, y: 724, r: 8, period: 6.5, kind: "train", label: "RUNAWAY" },
    missions: [
      { name: "Stoke the Boiler", kind: "bumper", goal: 14, reward: 100000 },
      { name: "Clear the Signals", kind: "lane", goal: 6, reward: 150000 },
      { name: "Spin the Wheels", kind: "spinner", goal: 30, reward: 200000 },
      { name: "Through the Tunnel", kind: "ramp", goal: 4, reward: 250000 },
      { name: "Load the Cars", kind: "target", goal: 6, reward: 200000 },
      { name: "All Aboard", kind: "star", goal: 7, reward: 300000 },
    ],
  },
  {
    id: "gingerbread", name: "Gingerbread Village",
    blurb: "Sweet and sticky: gumdrop bumpers, oven lock and a gingerbread man on the run",
    theme: { kind: "ginger", a: "#7e4c2b", b: "#6c4024", c: "#4a2916", rail: "#fff4f0", rail2: "#f06a8c", gold: "#ffd166", glow: "#ffb3c7", ink: "#fff4e0" },
    ...common(),
    bumpers: [
      { x: 64, y: 204, r: 12 }, { x: 144, y: 204, r: 12 }, { x: 104, y: 178, r: 11 }, { x: 104, y: 244, r: 12 },
      ...centreBumpers(),
      { x: 76, y: 560, r: 10 }, { x: 132, y: 560, r: 10 }, { x: 104, y: 520, r: 9 },
      { x: 60, y: 784, r: 10 }, { x: 148, y: 784, r: 10 }, { x: 104, y: 830, r: 9 },
    ],
    saucers: [{ x: 160, y: 170, r: 9, kind: "chimney", label: "OVEN" }, sleighSaucer(), { x: 104, y: 654, r: 9, kind: "mystery", label: "CANDY JAR" }],
    banks: [
      { drop: true, letters: "YUM", items: [{ x: 30, y: 470, w: 11, h: 14 }, { x: 30, y: 487, w: 11, h: 14 }, { x: 30, y: 504, w: 11, h: 14 }] },
      { drop: false, letters: "GUM", items: [{ x: 167, y: 470, w: 11, h: 14 }, { x: 167, y: 487, w: 11, h: 14 }, { x: 167, y: 504, w: 11, h: 14 }] },
    ],
    spinners: [{ x: 50, y: 608, w: 26, label: "SUGAR" }, { x: 158, y: 608, w: 26, label: "CANDY" }],
    ramps: ramps("CANDY RUN", "ICING LOOP"),
    stars: [{ x: 104, y: 468 }, { x: 52, y: 524 }, { x: 156, y: 524 }, { x: 62, y: 704 }, { x: 146, y: 704 }, { x: 104, y: 796 }, { x: 104, y: 870 }],
    mover: { x0: 46, x1: 162, y: 724, r: 8, period: 7.5, kind: "cookie", label: "RUN RUN" },
    missions: [
      { name: "Pop the Gumdrops", kind: "bumper", goal: 14, reward: 100000 },
      { name: "Ice the Cookies", kind: "lane", goal: 6, reward: 150000 },
      { name: "Spin the Sugar", kind: "spinner", goal: 30, reward: 200000 },
      { name: "Candy Run", kind: "ramp", goal: 4, reward: 250000 },
      { name: "Bake the Batch", kind: "target", goal: 6, reward: 200000 },
      { name: "Sprinkle Chain", kind: "star", goal: 7, reward: 300000 },
    ],
  },
];

export function getTable(id) { return TABLES.find(t => t.id === id) || TABLES[0]; }
