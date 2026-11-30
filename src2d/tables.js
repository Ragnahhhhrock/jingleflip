// Table definitions. All coordinates are logical pixels (y down). Table is 240 x 640.
export const W = 240, H0 = 640, DY = 240, H = H0 + DY; // H0 = original art height, DY = extra upper playfield
export const LANE_X = 223;            // plunger lane centre
export const BALL_R = 5;
export const MIRROR = 222;            // playfield mirror axis: x' = 222 - x

const mx = x => MIRROR - x;

// Geometry shared by every table: outer wall, top arch, plunger lane, in/outlanes, flipper aprons.
export function baseChains(dy = 0) {
  const arch = [];
  for (let i = 0; i <= 28; i++) {
    const a = Math.PI + (i / 28) * Math.PI;
    arch.push([120 + 112 * Math.cos(a), 150 + 112 * Math.sin(a)]);
  }
  return [
    { id: "outer", pts: [[8, 640 + dy], [8, 150], ...arch, [232, 150], [232, 640 + dy]] },
    { id: "lane", pts: [[214, 640 + dy], [214, 138]] },
    { id: "deflL", pts: [[14, 119], [46, 150]] },
    { id: "laneFloor", pts: [[214, 612 + dy], [232, 612 + dy]] },
    { id: "divL", pts: [[26, 440 + dy], [26, 528 + dy], [68, 562 + dy]] },
    { id: "divR", pts: [[mx(26), 440 + dy], [mx(26), 528 + dy], [mx(68), 562 + dy]] },
  ];
}

export function baseSlings(dy = 0) {
  // active face is the first edge A->C; kick along its normal
  const L = { pts: [[46, 468 + dy], [46, 520 + dy], [66, 532 + dy]], face: [0, 2] };
  const R = { pts: [[mx(46), 468 + dy], [mx(46), 520 + dy], [mx(66), 532 + dy]], face: [0, 2] };
  return [L, R];
}

export const FLIPPERS = [
  { side: "L", x: 68, y: 562, len: 36, rest: (28 * Math.PI) / 180, up: (-30 * Math.PI) / 180 },
  { side: "R", x: 154, y: 562, len: 36, rest: Math.PI - (28 * Math.PI) / 180, up: Math.PI + (30 * Math.PI) / 180 },
];

const lanesTop = () => [{ x: 76, y: 104 }, { x: 111, y: 104 }, { x: 146, y: 104 }];
const lanePosts = () => [[93, 88, 93, 118], [129, 88, 129, 118]];

export const TABLES0 = [
  {
    id: "workshop",
    name: "Santa's Workshop",
    blurb: "Toy-bench classic: bumpers, elf targets and the Sleigh Ramp",
    theme: { kind: "workshop", a: "#1c4a34", b: "#16392a", c: "#0f2a1e", rail: "#d52b2b", rail2: "#f6f1e6", gold: "#e0b04b", glow: "#ffd36b", ink: "#f6f1e6" },
    bumpers: [{ x: 88, y: 196, r: 10 }, { x: 134, y: 196, r: 10 }, { x: 111, y: 238, r: 10 }],
    scoop0: { x: 111, y: 168, r: 7, label: "CHIMNEY" },
    targets: { letters: "ELF", side: "L", items: [{ x: 8, y: 290, w: 9, h: 12 }, { x: 8, y: 306, w: 9, h: 12 }, { x: 8, y: 322, w: 9, h: 12 }] },
    spinner: { x: 40, y: 392, w: 22, label: "TOYS" },
    ramp: { x: 190, y: 372, r: 11, ox: 160, oy: 134, vx: -6, vy: 5, time: 1.1, label: "SLEIGH RAMP",
      path: [[190, 372], [206, 300], [206, 220], [190, 160], [160, 134]] },
    lanes: lanesTop(), lanePosts: lanePosts(),
    posts: [{ x: 26, y: 440, r: 2.5 }, { x: mx(26), y: 440, r: 2.5 }, { x: 58, y: 420, r: 3 }, { x: mx(58), y: 420, r: 3 }],
    kickback: { x: 17, y: 540 },
    missions: [
      { name: "Wrap the Presents", kind: "bumper", goal: 10, reward: 100000 },
      { name: "Feed the Reindeer", kind: "lane", goal: 6, reward: 150000 },
      { name: "Fix the Toy Line", kind: "spinner", goal: 25, reward: 200000 },
      { name: "Sleigh Run", kind: "ramp", goal: 3, reward: 250000 },
    ],
  },
  {
    id: "express",
    name: "North Pole Express",
    blurb: "Night train on the snowy line: diamond bumpers and a tunnel ramp",
    theme: { kind: "express", a: "#16284f", b: "#101d3c", c: "#0a1329", rail: "#b9c3d6", rail2: "#7e8aa3", gold: "#f2c14e", glow: "#8fd6ff", ink: "#e8f1ff" },
    bumpers: [{ x: 111, y: 176, r: 9 }, { x: 78, y: 210, r: 9 }, { x: 144, y: 210, r: 9 }, { x: 111, y: 244, r: 9 }],
    scoop0: { x: 50, y: 290, r: 7, label: "DEPOT" },
    targets: { letters: "NOEL", side: "R", items: [{ x: 205, y: 286, w: 9, h: 11 }, { x: 205, y: 300, w: 9, h: 11 }, { x: 205, y: 314, w: 9, h: 11 }, { x: 205, y: 328, w: 9, h: 11 }] },
    spinner: { x: 111, y: 336, w: 24, label: "WHEEL" },
    ramp: { x: 32, y: 382, r: 11, ox: 62, oy: 134, vx: 6, vy: 5, time: 1.1, label: "TUNNEL",
      path: [[32, 382], [20, 300], [20, 220], [34, 160], [62, 134]] },
    lanes: lanesTop(), lanePosts: lanePosts(),
    posts: [{ x: 26, y: 440, r: 2.5 }, { x: mx(26), y: 440, r: 2.5 }, { x: 58, y: 420, r: 3 }, { x: mx(58), y: 420, r: 3 }],
    kickback: { x: 17, y: 540 },
    missions: [
      { name: "Stoke the Boiler", kind: "bumper", goal: 12, reward: 100000 },
      { name: "Clear the Signals", kind: "lane", goal: 6, reward: 150000 },
      { name: "Load the Cars", kind: "scoop", goal: 2, reward: 200000 },
      { name: "Through the Tunnel", kind: "ramp", goal: 3, reward: 250000 },
    ],
  },
  {
    id: "gingerbread",
    name: "Gingerbread Village",
    blurb: "Sweet and sticky: gumdrop bumpers, an oven lock and a candy spinner",
    theme: { kind: "ginger", a: "#7a4a2a", b: "#6a3f23", c: "#4e2c17", rail: "#fff4f0", rail2: "#f06a8c", gold: "#ffd166", glow: "#ffb3c7", ink: "#fff4e0" },
    bumpers: [{ x: 70, y: 232, r: 10 }, { x: 111, y: 200, r: 10 }, { x: 152, y: 232, r: 10 }, { x: 111, y: 266, r: 8 }],
    scoop0: { x: 190, y: 304, r: 7, label: "OVEN" },
    targets: { letters: "YUM", side: "L", items: [{ x: 8, y: 196, w: 9, h: 12 }, { x: 8, y: 212, w: 9, h: 12 }, { x: 8, y: 228, w: 9, h: 12 }] },
    spinner: { x: 111, y: 166, w: 26, label: "CANDY" },
    ramp: { x: 32, y: 382, r: 11, ox: 62, oy: 134, vx: 6, vy: 5, time: 1.1, label: "CANDY RUN",
      path: [[32, 382], [22, 320], [22, 270], [34, 190], [62, 134]] },
    lanes: lanesTop(), lanePosts: lanePosts(),
    posts: [{ x: 26, y: 440, r: 2.5 }, { x: mx(26), y: 440, r: 2.5 }, { x: 58, y: 420, r: 3 }, { x: mx(58), y: 420, r: 3 }],
    kickback: { x: 17, y: 540 },
    missions: [
      { name: "Pop the Gumdrops", kind: "bumper", goal: 12, reward: 100000 },
      { name: "Ice the Cookies", kind: "lane", goal: 6, reward: 150000 },
      { name: "Spin the Sugar", kind: "spinner", goal: 25, reward: 200000 },
      { name: "Candy Run", kind: "ramp", goal: 3, reward: 250000 },
    ],
  },
];


// ---- build the live (full height) table from the 640px design: lower features drop by DY,
// the new upper field gets the Santa-and-reindeer centrepiece, extra bumpers and a second lock.
const D = Math.PI / 180;
// Upper-right mini flipper (driven by the right button) with a ledge feeding it from the right rail.
export const UPPER_L = { len: 30, rest: 30 * D, up: -28 * D };            // left-handed spec used for the sprite frames
export const UPPER = { side: "R", upper: true, x: 188, y: 418, len: 30, rest: Math.PI - 30 * D, up: Math.PI + 28 * D };
export const UPPER_LEDGE = { id: "ledge", pts: [[214, 382], [190, 413]] };
export function flippersLive() { return [...FLIPPERS.map(f => ({ ...f, y: f.y + DY })), UPPER]; }

export function makeLive(d) {
  const flip = d.ramp.x < 111;                       // centrepiece faces away from the ramp rail
  const X = x => (flip ? MIRROR - x : x);
  const sy = y => y + DY;
  const lower = o => ({ ...o, y: sy(o.y) });
  const rp = d.ramp, k = (sy(rp.y) - rp.oy) / (rp.y - rp.oy);
  const path = rp.path.map(([x, y], i, a) => (i === a.length - 1 ? [x, y] : [x, rp.oy + (y - rp.oy) * k]));
  path[0] = [rp.x, sy(rp.y)];
  const nose = { x: X(25), y: 246, r: 7, rudolph: true };
  const bumpers = [
    ...d.bumpers.map(lower),
    { x: X(58), y: 190, r: 8 }, { x: X(111), y: 174, r: 8 }, { x: X(164), y: 190, r: 8 },
    nose, { x: X(70), y: 237, r: 6 }, { x: X(97), y: 242, r: 6 }, { x: X(124), y: 247, r: 6 },
  ];
  return {
    ...d,
    flip,
    bumpers,
    scoops: [{ ...lower(d.scoop0), kind: "scoop" }, { x: X(164), y: 277, r: 8, label: "SLEIGH", sleigh: true, kind: "sleigh" }],
    targets: { ...d.targets, items: d.targets.items.map(lower) },
    spinner: lower(d.spinner),
    ramp: { ...rp, x: rp.x, y: sy(rp.y), path },
    posts: d.posts.map(lower),
    kickback: lower(d.kickback),
    centre: { nose: { x: nose.x, y: nose.y }, santa: { x: X(170), y: 252 } },
  };
}

export const TABLES = TABLES0.map(makeLive);
export function getTable(id) { return TABLES.find(t => t.id === id) || TABLES[0]; }
export function getTable0(id) { return TABLES0.find(t => t.id === id) || TABLES0[0]; }
