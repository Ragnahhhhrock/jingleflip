// Physics (planck / Box2D) + pinball rules for the 2D sprite tables.
import * as pl from "planck";
import { H, YF, LANE_X, LANE_REST_Y, DRAIN_Y, BALL_R as BR, baseChains, baseSlings, FLIPPERS, UPPER_LEDGE } from "./tables.js";

export const PPM = 16;
const V = (x, y) => pl.Vec2(x / PPM, y / PPM);
const DT = 1 / 240;
const BALL_R = BR / PPM;
const GRAVITY = 16;
const MAXV = 62;

export class Engine {
  constructor(def, emit) {
    this.def = def; this.emit = emit || (() => {});
    this.world = new pl.World({ gravity: pl.Vec2(0, GRAVITY) });
    this.hits = [];
    this.build();
    this.reset();
  }

  build() {
    const d = this.def, w = this.world;
    const g = (this.ground = w.createBody());
    const wall = { friction: 0.08, restitution: 0.28 };
    const segs = pts => { for (let i = 0; i < pts.length - 1; i++) g.createFixture(pl.Edge(V(...pts[i]), V(...pts[i + 1])), wall); };
    for (const ch of baseChains()) segs(ch.pts);
    segs(UPPER_LEDGE.pts);
    for (const [x0, y0, x1, y1] of d.lanePosts) segs([[x0, y0], [x1, y1]]);

    d.bumpers.forEach((b, i) => g.createFixture(pl.Circle(V(b.x, b.y), b.r / PPM), { friction: 0.1, restitution: 0.5, userData: { t: "bumper", i } }));
    for (const p of d.posts) g.createFixture(pl.Circle(V(p.x, p.y), p.r / PPM), { friction: 0.1, restitution: 0.55 });

    this.slings = baseSlings().map((s, i) => {
      g.createFixture(pl.Polygon(s.pts.map(p => V(...p))), { friction: 0.1, restitution: 0.25, userData: { t: "sling", i } });
      const [a, c] = [s.pts[s.face[0]], s.pts[s.face[1]]];
      const cen = [(s.pts[0][0] + s.pts[1][0] + s.pts[2][0]) / 3, (s.pts[0][1] + s.pts[1][1] + s.pts[2][1]) / 3];
      let nx = -(c[1] - a[1]), ny = c[0] - a[0];
      const L = Math.hypot(nx, ny); nx /= L; ny /= L;
      if ((a[0] - cen[0]) * nx + (a[1] - cen[1]) * ny < 0) { nx = -nx; ny = -ny; }
      return { a, c, n: [nx, ny], pulse: 0 };
    });

    // targets from banks (drop banks fall; stand-up banks light)
    this.targets = [];
    d.banks.forEach((bk, bi) => bk.items.forEach((t, j) => {
      const i = this.targets.length;
      const body = w.createBody({ type: "static", position: V(t.x + t.w / 2, t.y + t.h / 2) });
      body.createFixture(pl.Box(t.w / 2 / PPM, t.h / 2 / PPM), { friction: 0.1, restitution: 0.3, userData: { t: "target", i } });
      this.targets.push({ body, bank: bi, j, drop: bk.drop, letter: bk.letters[j], down: false, lit: false, pulse: 0, ...t });
    }));

    // moving target (kinematic)
    const m = d.mover;
    this.mover = { ...m, cx: (m.x0 + m.x1) / 2, amp: (m.x1 - m.x0) / 2, x: (m.x0 + m.x1) / 2, pulse: 0 };
    this.mover.body = w.createBody({ type: "kinematic", position: V(this.mover.x, m.y) });
    this.mover.body.createFixture(pl.Circle(m.r / PPM), { friction: 0.1, restitution: 0.6, userData: { t: "mover" } });

    // whirligig (kinematic bar that spins faster when struck)
    const wd = d.whirl;
    this.whirl = { ...wd, ang: 0, base: 1.1, spin: 1.1 };
    this.whirl.body = w.createBody({ type: "kinematic", position: V(wd.x, wd.y) });
    this.whirl.body.createFixture(pl.Box(wd.len / PPM, 1.3 / PPM), { friction: 0.1, restitution: 0.55, userData: { t: "whirl" } });
    this.whirl.body.createFixture(pl.Circle(3 / PPM), { friction: 0.1, restitution: 0.55, userData: { t: "whirl" } });

    this.flippers = FLIPPERS.map(f => {
      const body = w.createBody({ type: "kinematic", position: V(f.x, f.y), angle: f.rest });
      const r0 = f.r0 / PPM, r1 = f.r1 / PPM, L = f.len / PPM;
      const opts = { friction: 0.35, restitution: 0.12 };
      body.createFixture(pl.Polygon([pl.Vec2(0, -r0), pl.Vec2(L, -r1), pl.Vec2(L, r1), pl.Vec2(0, r0)]), opts);
      body.createFixture(pl.Circle(pl.Vec2(0, 0), r0), opts);
      body.createFixture(pl.Circle(pl.Vec2(L, 0), r1), opts);
      return { ...f, body, pressed: false, angle: f.rest, ang: f.rest };
    });

    w.on("begin-contact", c => {
      const a = c.getFixtureA(), b = c.getFixtureB(), ua = a.getUserData(), ub = b.getUserData();
      if (ua && ua.t === "ball") this.hits.push([ua.ball, ub]);
      else if (ub && ub.t === "ball") this.hits.push([ub.ball, ua]);
    });
  }

  reset() {
    for (const b of this.balls || []) this.world.destroyBody(b.body);
    this.balls = []; this.locked = 0;
    this.score = 0; this.ballNo = 1; this.mult = 1; this.presents = 0;
    this.state = "ready"; this.tilted = false; this.nudges = [];
    this.lit = this.def.lanes.map(() => false);
    this.starLit = this.def.stars.map(() => false);
    this.inlit = [false, false];
    this.kick = { L: true, R: true };
    this.saveT = 0; this.multiball = false; this.time = 0; this.acc = 0;
    this.skillT = 0; this.hotLane = 0;
    this.combo = { n: 0, t: -99, last: "" }; this.rampLit = 0; this.bumpHits = 0; this.superT = 0; this.treeN = 0;
    this.whirl.spin = this.whirl.base; this.whirl.ang = 0;
    this.mi = 0; this.mcount = 0; this.mloop = 1; this.bonusT = 0; this.ramps = 0;
    this.scoopHold = []; this.ejectQ = []; this.plunge = 0;
    this.spinners = this.def.spinners.map(() => ({ ang: 0, spin: 0 }));
    this.bumperPulse = this.def.bumpers.map(() => 0);
    this.saucerPulse = this.def.saucers.map(() => 0);
    this.bankReset = this.def.banks.map(() => 0);
    for (const t of this.targets) { t.down = false; t.lit = false; t.body.setActive(true); }
    this.serve();
  }

  get mission() { const m = this.def.missions[this.mi]; return { name: m.name, goal: m.goal, count: this.mcount }; }
  get active() { return this.balls.filter(b => b.state === "play").length; }

  pts(n, x, y) {
    const v = n * this.mult * (this.multiball ? 2 : 1);
    this.score += v;
    if (x !== undefined) this.emit("popup", { x, y, v });
    return v;
  }
  progress(kind) {
    const m = this.def.missions[this.mi];
    if (m.kind !== kind) return;
    if (++this.mcount >= m.goal) {
      const r = m.reward * this.mloop; this.score += r;
      this.emit("mission", { name: m.name, reward: r });
      this.mcount = 0; this.mi++;
      if (this.mi >= this.def.missions.length) { this.mi = 0; this.mloop++; }
    }
  }

  // a deliberate shot landed: chain shots within 3.2 s for a growing combo; ramp-to-ramp pays a cross-ramp bonus
  shot(kind, tag = "") {
    const c = this.combo, t = this.time, prev = c.last;
    c.n = t - c.t < 3.2 ? c.n + 1 : 1; c.t = t; c.last = kind + tag;
    if (c.n >= 2) { const n = Math.min(8, c.n); this.emit("combo", { n, v: this.pts(1500 * n) }); }
    if (kind === "ramp" && prev.startsWith("ramp") && prev !== "ramp" + tag) this.emit("crossRamp", { v: this.pts(10000) });
    this.tree({ ramp: 2, scoop: 1, lane: 1, target: 1, mover: 1, star: 0.5, whirl: 0.5, kick: 1 }[kind] || 0);
  }
  // Christmas-tree meter: 12 bulbs; a full tree pays a big award and a ball save
  tree(n) {
    this.treeN += n;
    if (this.treeN >= 12) { this.treeN -= 12; this.saveT = Math.max(this.saveT, 10); this.emit("tree", { v: this.pts(30000) }); }
  }

  addBall(x, y, vx = 0, vy = 0, state = "play") {
    const body = this.world.createBody({ type: "dynamic", position: V(x, y), bullet: true, linearDamping: 0.012 });
    const ball = { body, state, slow: 0, spinCd: [0, 0], scoopCd: 0, ride: 0, rx: x, ry: y, sp: 0, rampI: 0 };
    body.createFixture(pl.Circle(BALL_R), { density: 1, friction: 0.06, restitution: 0.32, userData: { t: "ball", ball } });
    body.setLinearVelocity(pl.Vec2(vx, vy));
    this.balls.push(ball);
    return ball;
  }
  removeBall(b) { this.world.destroyBody(b.body); this.balls.splice(this.balls.indexOf(b), 1); }

  serve() {
    this.tilted = false; this.nudges = [];
    this.balls.slice().forEach(b => this.removeBall(b));
    this.addBall(LANE_X, LANE_REST_Y, 0, 0, "play");
    this.state = "ready"; this.saveT = 0;
    this.emit("serve", { ballNo: this.ballNo });
  }

  launch(power) {
    if (this.state !== "ready") return false;
    const b = this.balls.find(q => q.body.getPosition().x * PPM > 204);
    if (!b) return false;
    const p = Math.max(0.08, Math.min(1, power));
    b.body.setLinearVelocity(pl.Vec2(0, -(36 + 30 * p)));
    this.state = "play"; this.saveT = this.multiball ? 12 : 8;
    this.skillT = 7;
    this.emit("launch", { power: p });
    return true;
  }

  setFlipper(side, on) {
    const was = this.flippers.some(f => f.side === side && f.pressed);
    for (const f of this.flippers) if (f.side === side) f.pressed = on;
    if (!on && was) this.emit("flipRelease", { side });
    if (on && !was) {
      this.emit("flip", { side });
      if (this.state === "play") { // lane change
        const n = this.lit.length, l = this.lit.slice();
        this.lit = this.lit.map((_, i) => l[(i + (side === "L" ? 1 : n - 1)) % n]);
      }
    }
  }

  nudge(dir) {
    if (this.state !== "play" || this.tilted) return;
    const t = this.time;
    this.nudges = this.nudges.filter(x => t - x < 5); this.nudges.push(t);
    for (const b of this.balls) if (b.state === "play") {
      const v = b.body.getLinearVelocity();
      b.body.setLinearVelocity(pl.Vec2(v.x + dir * 6, v.y - 3));
    }
    this.emit("nudge", {});
    if (this.nudges.length > 3) { this.tilted = true; for (const f of this.flippers) f.pressed = false; this.emit("tilt", {}); }
  }

  // ---- main step ----
  update(dt) {
    this.acc += Math.min(dt, 0.05);
    while (this.acc >= DT) { this.acc -= DT; this.step(); }
    for (const s of this.spinners) { s.ang += s.spin * dt * 14; s.spin = Math.max(0, s.spin - dt * 2.2); }
    for (const s of this.slings) s.pulse = Math.max(0, s.pulse - dt * 6);
    for (const t of this.targets) t.pulse = Math.max(0, t.pulse - dt * 4);
    this.mover.pulse = Math.max(0, this.mover.pulse - dt * 4);
    this.superT = Math.max(0, this.superT - dt);
    this.bumperPulse = this.bumperPulse.map(v => Math.max(0, v - dt * 6));
    this.saucerPulse = this.saucerPulse.map(v => Math.max(0, v - dt * 2));
    if (this.state === "bonus") {
      this.bonusT -= dt;
      if (this.bonusT <= 0) this.nextBall();
    }
  }

  step() {
    this.time += DT;
    // flippers
    for (const f of this.flippers) {
      const target = f.pressed && !this.tilted ? f.up : f.rest, diff = target - f.ang;
      const sp = f.pressed ? 22 : 14, mv = sp * DT;
      let w = 0;
      if (Math.abs(diff) <= mv) f.ang = target; else { f.ang += Math.sign(diff) * mv; w = Math.sign(diff) * sp; }
      f.body.setTransform(f.body.getPosition(), f.ang); f.body.setAngularVelocity(w);
      f.angle = f.ang;
    }
    // whirligig spin (decays back to idle) and skill-shot lane cycling while the ball waits in the plunger lane
    { const wh = this.whirl; wh.spin = Math.max(wh.base, wh.spin - 3 * DT); wh.ang += wh.spin * DT;
      wh.body.setTransform(wh.body.getPosition(), wh.ang); wh.body.setAngularVelocity(wh.spin); }
    this.hotLane = Math.floor(this.time * 1.8) % this.def.lanes.length;   // the flashing top lane: hit it while it flashes for a bonus
    if (this.skillT > 0) this.skillT -= DT;
    // mover target
    { const m = this.mover, ph = (this.time / m.period) * Math.PI * 2;
      m.x = m.cx + m.amp * Math.sin(ph);
      m.body.setTransform(V(m.x, m.y), 0); m.body.setLinearVelocity(pl.Vec2((m.amp * Math.cos(ph) * Math.PI * 2) / m.period / PPM, 0)); }
    this.world.step(DT, 8, 3);
    for (const [ball, ud] of this.hits.splice(0)) { if (ud) this.onHit(ball, ud); else if (ball.state === "play") this.emit("hit", { kind: "wall", sp: ball.sp || 0 }); }
    if (this.saveT > 0) this.saveT -= DT;
    this.bankReset.forEach((t, bi) => {
      if (t > 0 && (this.bankReset[bi] -= DT) <= 0) { for (const q of this.targets) if (q.bank === bi) { q.down = false; q.lit = false; q.body.setActive(true); } this.emit("bankUp", { bank: bi }); }
    });
    // held saucer balls & eject queue
    for (const h of this.scoopHold.slice()) if ((h.t -= DT) <= 0) { this.scoopHold.splice(this.scoopHold.indexOf(h), 1); this.eject(h.ball, h.sc); }
    if (this.ejectQ.length) { this.ejectQ[0].t -= DT; if (this.ejectQ[0].t <= 0) { const e = this.ejectQ.shift(); this.addBallFromScoop(e.sc); } }

    for (const b of this.balls.slice()) {
      if (b.state === "ramp") { this.rideRamp(b); continue; }
      if (b.state !== "play") continue;
      const p = b.body.getPosition(), x = p.x * PPM, y = p.y * PPM, v = b.body.getLinearVelocity(), sp = Math.hypot(v.x, v.y);
      if (sp > MAXV) b.body.setLinearVelocity(pl.Vec2((v.x * MAXV) / sp, (v.y * MAXV) / sp));
      b.rx = x; b.ry = y; b.sp = sp;
      if (b.spinCd[0] > 0) b.spinCd[0] -= DT; if (b.spinCd[1] > 0) b.spinCd[1] -= DT; if (b.scoopCd > 0) b.scoopCd -= DT; if (b.wCd > 0) b.wCd -= DT;
      this.sensors(b, x, y, v, sp);
      if (b.state !== "play") continue;
      if (y > DRAIN_Y && x < 204) { this.drain(b); continue; }
      // stuck guard
      if (sp < 0.35 && y < YF - 60 && x < 200) { if ((b.slow += DT) > 3.2) { b.slow = 0; b.body.applyLinearImpulse(pl.Vec2((Math.random() - 0.5) * 3, -2.4), b.body.getWorldCenter()); } } else b.slow = 0;
    }
    // ball fell back to the plunger lane: a lone ball goes back to "ready"; during multiball it is auto-plunged so it can't soft-lock
    for (const b of this.balls) {
      if (b.state !== "play") continue;
      const p = b.body.getPosition();
      if (p.x * PPM > 204 && p.y * PPM > LANE_REST_Y - 8 && b.sp < 0.6) {
        b.lane = (b.lane || 0) + DT;
        if (this.balls.length === 1) { if (this.state === "play" && b.lane > 0.5) { this.state = "ready"; b.lane = 0; } }
        else if (b.lane > 1.2) { b.body.setLinearVelocity(pl.Vec2(0, -(36 + 30 * 0.8))); b.lane = 0; this.emit("launch", { power: 0.8 }); }
      } else b.lane = 0;
    }
  }

  onHit(ball, ud) {
    const p = ball.body.getPosition(), x = p.x * PPM, y = p.y * PPM;
    if (ball.state !== "play") return;
    if (!["bumper", "sling", "mover", "target", "whirl"].includes(ud.t)) this.emit("hit", { kind: ud.t, sp: ball.sp || 0 });
    if (ud.t === "bumper") {
      const b = this.def.bumpers[ud.i], dx = x - b.x, dy = y - b.y, L = Math.hypot(dx, dy) || 1, v = ball.body.getLinearVelocity();
      const s = Math.min(30, 12 + Math.hypot(v.x, v.y) * 0.3);
      ball.body.setLinearVelocity(pl.Vec2((dx / L) * s, (dy / L) * s));
      this.bumperPulse[ud.i] = 1; this.presents++; this.bumpHits++;
      this.pts((b.rudolph ? 2500 : 500) * (this.superT > 0 ? 3 : 1), b.x, b.y - b.r - 4);
      if (b.rudolph && this.multiball) this.emit("jackpot", { v: this.pts(15000, b.x, b.y - b.r - 14) });
      if (this.superT <= 0 && this.bumpHits % 25 === 0) { this.superT = 12; this.emit("superBumpers", {}); }
      this.tree(0.34);
      this.progress("bumper");
      this.emit(b.rudolph ? "rudolph" : "bumper", { i: ud.i });
    } else if (ud.t === "sling") {
      const s = this.slings[ud.i];
      if ((x - s.a[0]) * s.n[0] + (y - s.a[1]) * s.n[1] > 0) {
        const v = ball.body.getLinearVelocity();
        ball.body.setLinearVelocity(pl.Vec2(v.x + s.n[0] * 14, v.y + s.n[1] * 14));
        s.pulse = 1; this.pts(100, x, y - 8); this.emit("sling", { i: ud.i });
      }
    } else if (ud.t === "mover") {
      const m = this.mover, dx = x - m.x, dy = y - m.y, L = Math.hypot(dx, dy) || 1;
      ball.body.setLinearVelocity(pl.Vec2((dx / L) * 22, (dy / L) * 22));
      m.pulse = 1; this.pts(1500, m.x, m.y - 14); this.presents++; this.emit("mover", {}); this.shot("mover");
    } else if (ud.t === "whirl") {
      if (ball.wCd > 0) return; ball.wCd = 0.18;
      const wh = this.whirl; wh.spin = Math.min(14, wh.spin + 5);
      this.pts(750 + 250 * Math.floor(wh.spin), wh.x, wh.y - wh.len - 6); this.presents++;
      if (wh.spin >= 11) this.emit("whirlJackpot", { v: this.pts(10000, wh.x, wh.y - wh.len - 16) });
      this.emit("whirl", { spin: wh.spin }); this.shot("whirl");
    } else if (ud.t === "target") {
      const t = this.targets[ud.i];
      if (t.down) return;
      t.pulse = 1; this.presents++; this.pts(1000, t.x + 4, t.y - 4); this.progress("target");
      this.emit("target", { i: ud.i }); this.shot("target");
      const mates = this.targets.filter(q => q.bank === t.bank);
      if (t.drop) {
        t.down = true; t.body.setActive(false);
        if (mates.every(q => q.down)) {
          this.score += 10000 * this.mult; this.mult = Math.min(5, this.mult + 1);
          this.emit("bank", { letters: this.def.banks[t.bank].letters }); this.bankReset[t.bank] = 1.4; this.tree(2);
        }
      } else {
        t.lit = true;
        if (mates.every(q => q.lit)) {
          this.score += 15000 * this.mult; this.kick.L = this.kick.R = true;
          this.emit("standup", { letters: this.def.banks[t.bank].letters }); this.bankReset[t.bank] = 0.8; this.tree(2);
        }
      }
    }
  }

  sensors(b, x, y, v, sp) {
    const d = this.def;
    // top rollover lanes
    d.lanes.forEach((l, i) => {
      if (Math.abs(x - l.x) < 6 && Math.abs(y - l.y) < 8 && !this.lit[i]) {
        this.lit[i] = true; this.pts(1000, l.x, l.y - 8); this.progress("lane"); this.emit("lane", { i }); this.shot("lane");
        if (i === this.hotLane) { if (this.skillT > 0) this.emit("skill", { v: this.pts(50000, l.x, l.y - 18) }); else this.emit("hotLane", { v: this.pts(15000, l.x, l.y - 18) }); }
        this.skillT = 0;
        if (this.lit.every(Boolean)) {
          this.lit = this.lit.map(() => false); this.mult = Math.min(5, this.mult + 1); this.kick.L = this.kick.R = true;
          this.score += 5000 * this.mult; this.emit("lanesDone", {});
        }
      }
    });
    // star rollovers
    d.stars.forEach((s, i) => {
      if (!this.starLit[i] && Math.abs(x - s.x) < 5 && Math.abs(y - s.y) < 5) {
        this.starLit[i] = true; this.pts(750, s.x, s.y - 8); this.progress("star"); this.emit("star", { i }); this.shot("star");
        if (this.starLit.every(Boolean)) {
          this.starLit = this.starLit.map(() => false); this.score += 20000 * this.mult; this.presents += 5;
          this.emit("starsDone", {});
        }
      }
    });
    // inlane rollovers
    d.inlanes.forEach((l, i) => {
      if (!this.inlit[i] && Math.abs(x - l.x) < 6 && Math.abs(y - l.y) < 7 && v.y > 0) {
        this.inlit[i] = true; this.pts(500, l.x, l.y - 8); this.emit("inlane", { i });
        if (this.inlit.every(Boolean)) { this.inlit = [false, false]; this.pts(5000); this.mult = Math.min(5, this.mult + 1); this.emit("inlanesDone", {}); }
      }
    });
    // spinners
    d.spinners.forEach((s, i) => {
      if (b.spinCd[i] <= 0 && Math.abs(x - s.x) < s.w / 2 && Math.abs(y - s.y) < 5 && sp > 7) {
        b.spinCd[i] = 0.1; this.spinners[i].spin = Math.min(3, this.spinners[i].spin + 1.2);
        this.pts(150, s.x, s.y - 10); this.progress("spinner"); this.emit("spin", { i }); this.tree(0.1);
      }
    });
    // ramp mouths
    d.ramps.forEach((r, i) => {
      if (b.state === "play" && Math.hypot(x - r.x, y - r.y) < r.r && v.y < -8 && sp > 14) this.startRamp(b, i);
    });
    if (b.state !== "play") return;
    // saucers
    d.saucers.forEach((sc, i) => {
      if (b.state === "play" && b.scoopCd <= 0 && Math.hypot(x - sc.x, y - sc.y) < sc.r - 1 && sp < 30) this.captureScoop(b, sc, i);
    });
    // kickbacks (outlane save)
    for (const k of d.kickbacks) {
      if (this.kick[k.side] && Math.abs(x - k.x) < 9 && Math.abs(y - k.y) < 8 && v.y > 0) {
        this.kick[k.side] = false; b.body.setLinearVelocity(pl.Vec2(k.side === "L" ? 1.5 : -1.5, -48));
        this.emit("kickback", { side: k.side }); this.pts(2000, k.x, k.y - 12); this.shot("kick");
      }
    }
  }

  startRamp(b, i) {
    const r = this.def.ramps[i];
    b.state = "ramp"; b.ride = 0; b.rampI = i; b.body.setActive(false);
    this.ramps++;
    const lit = this.rampLit === i, base = 5000 + 2000 * Math.min(4, this.ramps - 1);
    this.pts(lit ? base * 3 : base, r.x, r.y - 16);
    if (lit) this.rampLit = 1 - i;               // the other ramp lights up: alternate ramps for the x3 and the cross-ramp bonus
    this.progress("ramp"); this.emit("ramp", { i, lit }); this.shot("ramp", String(i));
  }
  rideRamp(b) {
    const r = this.def.ramps[b.rampI], pts = r.path;
    b.ride += DT;
    const t = Math.min(1, b.ride / r.time);
    let len = 0; const segs = [];
    for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push(L); len += L; }
    let want = t * len, i = 0;
    while (i < segs.length - 1 && want > segs[i]) { want -= segs[i]; i++; }
    const f = Math.min(1, want / segs[i]);
    b.rx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f; b.ry = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f; b.sp = 0;
    if (t >= 1) {
      b.state = "play"; b.body.setActive(true); b.body.setTransform(V(r.ox, r.oy), 0);
      b.body.setLinearVelocity(pl.Vec2(r.vx, r.vy)); b.scoopCd = 0.3;
    }
  }

  captureScoop(b, sc, i) {
    b.state = "scoop"; b.body.setActive(false); b.rx = sc.x; b.ry = sc.y;
    this.saucerPulse[i] = 1;
    this.pts(sc.kind === "sleigh" ? 5000 : 3000, sc.x, sc.y - 12); this.progress("scoop"); this.shot("scoop");
    if (sc.kind === "sleigh") {
      this.locked++; this.emit("lock", { n: this.locked });
      this.removeBall(b);
      if (this.locked >= 3) {
        this.locked = 0; this.multiball = true; this.saveT = 14;
        for (let k = 0; k < 3; k++) this.ejectQ.push({ t: 0.6 + k * 0.7, sc });
        this.emit("multiball", {});
        return;
      }
      if (this.active === 0 && !this.ejectQ.length) { this.addBall(LANE_X, LANE_REST_Y, 0, 0, "play"); this.state = "ready"; this.saveT = 0; }
      return;
    }
    if (sc.kind === "mystery") this.mystery(sc);
    else this.emit("scoop", { i });
    this.scoopHold.push({ ball: b, sc, t: 1.0 });
  }
  mystery(sc) {
    const opts = [
      () => { this.score += 25000 * this.mult; return "25,000 POINTS"; },
      () => { this.saveT = Math.max(this.saveT, 12); return "BALL SAVE 12s"; },
      () => { this.mult = Math.min(5, this.mult + 1); return `MULTIPLIER x${this.mult}`; },
      () => { this.kick.L = this.kick.R = true; return "KICKBACKS LIT"; },
      () => { this.presents += 10; return "+10 PRESENTS"; },
    ];
    this.emit("mystery", { text: opts[Math.floor(Math.random() * opts.length)]() });
  }
  eject(b, sc) {
    b.state = "play"; b.body.setActive(true); b.body.setTransform(V(sc.x, sc.y + sc.r + 6), 0);
    b.body.setLinearVelocity(pl.Vec2((Math.random() - 0.5) * 14, 10)); b.scoopCd = 1.0; this.emit("eject", {});
  }
  addBallFromScoop(sc) {
    const b = this.addBall(sc.x, sc.y + sc.r + 6, (Math.random() - 0.5) * 18, 10, "play"); b.scoopCd = 1.0; this.emit("eject", {});
  }

  drain(b) {
    this.removeBall(b);
    this.emit("drain", {});
    if (this.active > 0 || this.scoopHold.length || this.ejectQ.length || this.balls.some(q => q.state !== "play")) {
      if (this.active === 1 && this.multiball && !this.ejectQ.length) { this.multiball = false; this.emit("multiballEnd", {}); }
      return;
    }
    this.multiball = false;
    if (this.saveT > 0 && !this.tilted) { this.addBall(LANE_X, LANE_REST_Y, 0, 0, "play"); this.state = "ready"; this.saveT = 0; this.emit("save", {}); return; }
    if (this.locked > 0) { this.addBall(LANE_X, LANE_REST_Y, 0, 0, "play"); this.state = "ready"; return; }
    const bonus = this.tilted ? 0 : this.presents * 500 * this.mult;
    this.score += bonus; this.bonusT = 2.6; this.state = "bonus";
    this.emit("bonus", { bonus, presents: this.presents, mult: this.mult });
  }
  nextBall() {
    if (this.ballNo >= 3) { this.state = "over"; this.emit("over", { score: this.score }); return; }
    this.ballNo++; this.presents = 0; this.mult = 1; this.lit = this.lit.map(() => false);
    for (const f of this.flippers) f.pressed = false;
    this.serve();
  }
}
