/* The letters of the logo as real objects: solid shapes cut from their own outlines, each with its true weight, balance point
   and resistance to turning (lib/letters.ts). No page code here; lib/loose-letters.ts draws it.

   - Held: the point picked up stays exactly under the pointer. The letter hangs from it: it sags towards its heavier side,
     and swings as the hand speeds up and slows down.
   - Let go: it keeps the speed and turn it had. Thrown, it flies and knocks against the edge of the page before it turns for home.
   - Home: one curve, worked out in full as it sets off and then followed exactly (see plan). It leaves with the speed the letter has,
     takes the lowest arc that clears its neighbours, straightens on the way, lands from straight above and never passes its line.
   - Contact: a letter in the hand or in the air pushes the others along their edges. They lean out of its way, up to a limit,
     then let it pass; a critically damped pull brings them back.

   Fixed steps of 1/240s, whatever the screen's refresh rate. Distances in pixels, y downwards; angles in radians, clockwise. */
import { LETTERS } from "@/lib/letters";

export const STEP = 1 / 240;
const TAU = Math.PI * 2;
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

const PULL = 12; // how briskly a pushed letter comes back, per second, for one of average weight
const HOME = 13.5, LINE_UP = 1.35; // the same for the flight home; sideways and turning come right sooner than height, so it lands from straight above
const UPRIGHT = 58, SAG = 18, SWING = 5; // in the hand: how firmly it is held upright, how far its weight tips it, how soon a swing dies
const FIRM = 0.12; // how much the letters it pushes can turn it: they make way for the hand, not the hand for them
const LINGER = 0.4; // how long a thrown letter may wait in the air for a clean way home, in seconds
const GIVE = 200; // how far another letter can push one out of its place before it lets it pass, in the artwork's units

// One step of a critically damped pull to 0, solved exactly: from rest it cannot pass 0, whatever the rate
let at = 0, speed = 0;
const ease = (x: number, v: number, rate: number) => {
  const e = Math.exp(-rate * STEP), c = v + rate * x;
  at = (x + c * STEP) * e; speed = (v - rate * c * STEP) * e;
};

// The flight home, for one direction: (c0 + c1 t + c2 t^2 + c3 t^3) e^(-rate t). The first three are set by where the letter is, how fast
// it is going and that it starts without a jolt; it is critically damped, so it stops at 0 without passing it. c3 is the arc
type Curve = { c: number[]; rate: number };
const curve = (x: number, v: number, rate: number): Curve => ({ c: [x, v + rate * x, rate * v + (rate * rate * x) / 2, 0], rate });
const follow = ({ c, rate }: Curve, t: number) => (c[0] + t * (c[1] + t * (c[2] + t * c[3]))) * Math.exp(-rate * t);
type Way = { t: number; x: Curve; y: Curve; a: Curve };

// A convex shape, clockwise: corners and each side's outward normal, as cut and as it lies on the page now
type Solid = { n: number; x: number[]; y: number[]; nx: number[]; ny: number[]; X: number[]; Y: number[]; NX: number[]; NY: number[] };

export type Body = {
  on: boolean; line: number; // line 2 is there only in the lockup
  mass: number; k2: number; rate: number; reach: number; solids: Solid[];
  hx: number; hy: number; // where its balance point belongs on the page
  ox: number; oy: number; // from there to the middle of its box, which the styles turn it about
  left: number; right: number; top: number; bottom: number; // the space it fills at home
  x: number; y: number; a: number; // away from home, and turned
  vx: number; vy: number; va: number;
  px: number; py: number; pa: number; // a step ago, to draw between steps
  ux: number; uy: number; ua: number; // how it moves in this step
  up: number; // the nearest way up, however often it has turned
  flying: boolean; air: number; pace: number; way: Way | null; // in the air, for how many seconds more; then how briskly it goes home, and the curve it is on
  l: number; r: number; t: number; b: number; // the space it fills now
  tx: number; ty: number; im: number; ii: number; // for contact: the point it turns about, and how easily it moves and turns
};
type Contact = { a: Body | null; b: Body; nx: number; ny: number; x: number; y: number; ra: number; rb: number; k: number; want: number; live: boolean; back: number; most: number; pu: number; pv: number; pt: number };

export class Letters {
  bodies: Body[] = LETTERS.map((l) => ({
    on: true, line: l.line, mass: l.mass, k2: 1, rate: PULL * Math.pow(l.mass, -0.16), reach: 0, solids: [], hx: 0, hy: 0, ox: 0, oy: 0, left: 0, right: 0, top: 0, bottom: 0,
    x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, px: 0, py: 0, pa: 0, ux: 0, uy: 0, ua: 0, up: 0, flying: false, air: 0, pace: 1, way: null, l: 0, r: 0, t: 0, b: 0, tx: 0, ty: 0, im: 0, ii: 0,
  }));
  held = -1;
  target = { x: 0, y: 0 }; // the pointer
  private grip = { x: 0, y: 0 }; // where the letter is held, from its balance point
  private hand = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0 }; // the pointer step by step, and smoothed over three hundredths of a second for its speed
  private hard = 0; // how solid the letters are to each other
  private fade = 0.2;
  private spare = 0;
  private unit = 1;
  private W = 0;
  private H = 0;

  // The logo's place and size on the page
  fit(left: number, top: number, unit: number, lines: number, W: number, H: number) {
    this.W = W; this.H = H; this.unit = unit;
    this.bodies.forEach((b, i) => {
      const l = LETTERS[i];
      b.on = l.line <= lines;
      b.hx = left + l.cx * unit; b.hy = top + l.cy * unit;
      b.ox = (l.x + l.w / 2 - l.cx) * unit; b.oy = (l.y + l.h / 2 - l.cy) * unit;
      b.left = left + l.x * unit; b.right = b.left + l.w * unit; b.top = top + l.y * unit; b.bottom = b.top + l.h * unit;
      b.k2 = (l.k * unit) ** 2;
      b.solids = l.solid.map((p) => {
        const x = p.map((q) => q[0] * unit), y = p.map((q) => q[1] * unit), nx: number[] = [], ny: number[] = [];
        p.forEach((_, m) => { const o = (m + 1) % p.length, ex = x[o] - x[m], ey = y[o] - y[m], d = Math.hypot(ex, ey); nx.push(ey / d); ny.push(-ex / d); });
        return { n: p.length, x, y, nx, ny, X: [...x], Y: [...y], NX: [...nx], NY: [...ny] };
      });
      b.reach = Math.max(...b.solids.flatMap((s) => s.x.map((x, m) => Math.hypot(x, s.y[m]))));
    });
  }

  // Is this point on the letter
  touches(i: number, x: number, y: number) {
    this.place(this.bodies[i]);
    return this.bodies[i].solids.some((s) => s.X.every((X, m) => (x - X) * s.NX[m] + (y - s.Y[m]) * s.NY[m] < 0));
  }

  // Take hold of a letter at a point. Caught in the air, its flight becomes swing about that point
  grab(i: number, x: number, y: number) {
    const b = this.bodies[i], c = Math.cos(b.a), s = Math.sin(b.a), rx = b.hx + b.x - x, ry = b.hy + b.y - y;
    b.a -= b.up; b.pa -= b.up; b.up = 0;
    b.va = (rx * b.vy - ry * b.vx + b.k2 * b.va) / (b.k2 + rx * rx + ry * ry);
    this.grip = { x: -(c * rx + s * ry), y: -(c * ry - s * rx) };
    this.target = { x, y };
    this.hand = { x, y, sx: x, sy: y, vx: 0, vy: 0 };
    this.held = i; b.way = null; b.flying = false;
  }

  // Let go. The faster it is thrown the longer it flies before it turns for home, unless it is thrown at its own gap: then it goes straight in
  drop(gently = false) {
    const b = this.bodies[this.held], { hand } = this;
    if (!b) return;
    hand.x = this.target.x; hand.y = this.target.y;
    this.hang(b);
    b.px = b.x; b.py = b.y;
    const rx = b.hx + b.x - hand.x, ry = b.hy + b.y - hand.y;
    b.va = gently ? 0 : clamp(b.va, -16, 16);
    if (gently) hand.vx = hand.vy = 0;
    b.vx = hand.vx - b.va * ry; b.vy = hand.vy + b.va * rx;
    const v = Math.hypot(b.vx, b.vy), k = Math.min(1, 4200 / (v || 1)), thrown = clamp((v - 250) / 1700, 0, 1), t = -b.y / b.vy;
    b.vx *= k; b.vy *= k;
    const aimed = b.y * b.vy < 0 && t < 0.5 && Math.abs(b.x + b.vx * t) < (b.right - b.left) / 2;
    this.fade = 0.2;
    this.held = -1;
    if (aimed || !thrown) { b.pace = 1; this.plan(b); }
    else this.release(b, thrown * 0.3, 1);
  }

  // Send a letter home after hanging in the air for a time
  release(b: Body, air: number, pace: number) { b.flying = true; b.air = air; b.pace = pace; b.way = null; }

  // Work out the whole flight home from where the letter is and how it is moving.
  // Unless it must go now, it waits while the way would leave the page, or while its spin would have to be hurried to bring it upright
  private plan(b: Body, must = true) {
    this.place(b);
    const far = Math.hypot(b.x, b.y), base = HOME * b.pace * Math.pow(b.mass, -0.12) * clamp(Math.pow(300 / (far || 1), 0.18), 0.76, 1.3);
    // Coming in too fast to stop at that rate, it is brought in faster, never past its line
    const falling = b.y * b.vy < 0 ? -b.vy / b.y : 0, most = 45;
    if (falling * 1.8 > most) b.vy *= most / (falling * 1.8);
    const rate = clamp(falling * 1.8, base, most), side = Math.max(rate, base * LINE_UP * (1 + 0.2 * clamp((Math.abs(b.x) - 300) / 700, 0, 1))), turn = base * LINE_UP;
    // It comes to rest the way up its own spin is carrying it. Turning slowly, that is the nearest; the faster it spins, the less it may turn back.
    // If a moment more in the air would bring it round by itself, it takes that moment
    const spin = Math.abs(b.va), dir = b.va < 0 ? -1 : 1, stop = (dir * b.a + (1.6 * spin) / turn) / TAU, up = Math.ceil(stop - clamp(0.5 - spin * 0.03, 0.15, 0.5)), short = (up - stop - 0.2) * TAU;
    if (!must && short > 0 && short < spin * (b.air + LINGER)) return;
    b.up = TAU * dir * up;
    const way: Way = { t: 0, x: curve(b.x, b.vx, side), y: curve(b.y, b.vy, rate), a: curve(b.a - b.up, b.va, turn) };
    // The arc: at each moment, how much higher it would have to be to clear the neighbours it still overlaps, sideways, as it is turned then.
    // Pulled down below its line, it comes back from underneath instead, if that is the shorter way
    const keep = { x: b.x, y: b.y, a: b.a }, clear = 20 * this.unit, low = b.y > (b.bottom - b.top) / 2;
    const L = Math.min(0, b.l) - 2, R = Math.max(this.W, b.r) + 2, T = Math.min(0, b.t) - 2, B = Math.max(this.H, b.b) + 2;
    let over = 0, under = 0, above = Infinity, below = Infinity, out = false;
    for (let n = 1; n <= 60; n++) {
      const t = (n / 60) * (14 / rate), s = rate * t, rise = (s ** 3 / 6) * Math.exp(-s), y = follow(way.y, t);
      b.x = follow(way.x, t); b.y = 0; b.a = follow(way.a, t);
      this.place(b);
      if (b.l < L || b.r > R || b.t + y < T || b.b + y > B) out = true;
      above = Math.min(above, (b.t + y - 8) / rise); below = Math.min(below, (this.H - 8 - b.b - y) / rise);
      if (s < 2) continue;
      for (const o of this.bodies) {
        if (o === b || !o.on || o.line !== b.line || Math.min(b.r, o.right) - Math.max(b.l, o.left) < clear) continue;
        over = Math.max(over, (b.b + y - o.top) / rise); under = Math.max(under, (o.bottom - b.t - y) / rise);
      }
    }
    Object.assign(b, keep);
    this.place(b);
    way.y.c[3] = (rate ** 3 / 6) * (low && under < Math.min(over, below) ? under : -Math.max(0, Math.min(over, above)));
    if (out && !must) { b.up = 0; return; }
    b.way = way; b.flying = false;
  }

  // A push at one point: it moves the letter and turns it. One on its way home is left alone
  nudge(i: number, x: number, y: number, dvx: number, dvy: number) {
    if (this.bodies[i].way || this.bodies[i].flying) return;
    const b = this.bodies[i], rx = x - b.hx - b.x, ry = y - b.hy - b.y;
    b.vx += dvx; b.vy += dvy;
    b.va = clamp(b.va + ((rx * dvy - ry * dvx) / b.k2) * 0.5, -5, 5);
  }

  // Move on by a frame. Returns how far the frame falls between the last two steps, for drawing
  run(dt: number, walls: boolean) {
    this.spare += dt;
    for (let n = Math.floor(this.spare / STEP + 1e-6); n > 0; n--) {
      this.step(walls, this.hand.x + (this.target.x - this.hand.x) / n, this.hand.y + (this.target.y - this.hand.y) / n);
      this.spare -= STEP;
    }
    return clamp(this.spare / STEP, 0, 1);
  }

  // Where to draw a letter: how far the middle of its box is from home, and its turn. In the hand it is exactly where the pointer is
  pose(i: number, k: number) {
    const b = this.bodies[i], w = b.way;
    let x = b.px + (b.x - b.px) * k, y = b.py + (b.y - b.py) * k, a = b.pa + (b.a - b.pa) * k;
    if (w && w.t > 0) { const t = w.t - STEP + k * STEP; x = follow(w.x, t); y = follow(w.y, t); a = follow(w.a, t) + b.up; }
    const c = Math.cos(a), s = Math.sin(a);
    if (i === this.held) { x = this.target.x - b.hx - c * this.grip.x + s * this.grip.y; y = this.target.y - b.hy - s * this.grip.x - c * this.grip.y; }
    return { x: x + c * b.ox - s * b.oy - b.ox, y: y + s * b.ox + c * b.oy - b.oy, a: a - b.up };
  }

  private step(walls: boolean, handX: number, handY: number) {
    const { bodies } = this, held = this.bodies[this.held], on = bodies.filter((b) => b.on);
    if (held) this.hard = Math.min(1, this.hard + STEP * 14);
    else if (!on.some((b) => b.flying)) this.hard = Math.max(0, this.hard - STEP / this.fade);
    for (const b of on) {
      b.px = b.x; b.py = b.y; b.pa = b.a;
      this.place(b);
      if (b === held) this.swing(b, handX, handY);
      else {
        b.tx = b.hx + b.x; b.ty = b.hy + b.y; b.im = 1 / b.mass; b.ii = b.im / b.k2;
        // Its time in the air is up: it turns for home as soon as there is a way that stays on the page, and before long whatever happens
        if (b.flying && (b.air -= STEP) <= 0) this.plan(b, !walls || b.air < -LINGER);
        if (b.flying) this.fly(b);
        else if (b.way) this.fall(b, b.way);
        else this.back(b);
      }
    }
    const contacts: Contact[] = [];
    if (this.hard > 0) for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) this.meet(on[i], on[j], contacts);
    if (walls) for (const b of on) if (b !== held) this.edges(b, contacts);
    if (contacts.length) this.solve(contacts, held);
    for (const b of on) {
      b.a += b.ua * STEP;
      if (b === held) this.hang(b);
      else { b.x += b.ux * STEP; b.y += b.uy * STEP; }
      if (walls && b.flying) this.keep(b);
    }
  }

  // No part of a letter in the air passes the edge of the page, or goes further past it than where it was let go
  private keep(b: Body) {
    const { l, r, t, b: low } = b;
    this.place(b);
    b.x += Math.max(0, Math.min(0, l) - b.l) - Math.max(0, b.r - Math.max(this.W, r));
    b.y += Math.max(0, Math.min(0, t) - b.t) - Math.max(0, b.b - Math.max(this.H, low));
  }

  // Put the point it is held by where the hand is
  private hang(b: Body) {
    const c = Math.cos(b.a), s = Math.sin(b.a), { grip, hand } = this;
    b.x = hand.x - b.hx - c * grip.x + s * grip.y; b.y = hand.y - b.hy - s * grip.x - c * grip.y;
  }

  // Lay the letter's shapes out where it is now
  private place(b: Body) {
    const c = Math.cos(b.a), s = Math.sin(b.a), X = b.hx + b.x, Y = b.hy + b.y;
    b.l = b.t = Infinity; b.r = b.b = -Infinity;
    for (const q of b.solids) for (let m = 0; m < q.n; m++) {
      const x = (q.X[m] = X + c * q.x[m] - s * q.y[m]), y = (q.Y[m] = Y + s * q.x[m] + c * q.y[m]);
      q.NX[m] = c * q.nx[m] - s * q.ny[m]; q.NY[m] = s * q.nx[m] + c * q.ny[m];
      if (x < b.l) b.l = x; if (x > b.r) b.r = x; if (y < b.t) b.t = y; if (y > b.b) b.b = y;
    }
  }

  // In the hand: a pendulum hung from the point it was picked up by. Its weight tips it, and every change in the hand's speed swings it
  private swing(b: Body, handX: number, handY: number) {
    const { hand } = this, rx = b.hx + b.x - hand.x, ry = b.hy + b.y - hand.y, arm = b.k2 + rx * rx + ry * ry, { vx, vy } = hand;
    b.tx = hand.x; b.ty = hand.y; b.im = 0; b.ii = FIRM / (b.mass * arm);
    b.ux = (handX - hand.x) / STEP; b.uy = (handY - hand.y) / STEP;
    hand.x = handX; hand.y = handY;
    ease(hand.sx - handX, hand.vx, 70); hand.sx = handX + at; hand.vx = speed;
    ease(hand.sy - handY, hand.vy, 70); hand.sy = handY + at; hand.vy = speed;
    b.va += (ry * (hand.vx - vx) - rx * (hand.vy - vy)) / arm + UPRIGHT * (((SAG / UPRIGHT) * Math.sqrt(b.k2) * rx) / arm - Math.sin(b.a)) * STEP;
    b.va *= Math.exp(-SWING * STEP);
    b.ua = b.va; b.vx = hand.vx; b.vy = hand.vy;
  }

  // In the air: nothing acts on it but a little drag
  private fly(b: Body) {
    const drag = Math.exp(-0.5 * STEP);
    b.vx *= drag; b.vy *= drag; b.va *= drag;
    b.ux = b.vx; b.uy = b.vy; b.ua = b.va;
  }

  // On the way home: along the curve. Nothing can push it off
  private fall(b: Body, w: Way) {
    w.t += STEP;
    b.vx = b.ux = (follow(w.x, w.t) - b.x) / STEP; b.vy = b.uy = (follow(w.y, w.t) - b.y) / STEP; b.va = b.ua = (follow(w.a, w.t) + b.up - b.a) / STEP;
    b.im = b.ii = 0;
    if (Math.hypot(b.x, b.y) < 0.5 && Math.hypot(b.vx, b.vy) < 8 && Math.abs(b.a - b.up) < 0.002) b.way = null; // home: loose again
  }

  // Pushed out of place: pulled straight back, critically damped
  private back(b: Body) {
    ease(b.x, b.vx, b.rate); b.ux = (at - b.x) / STEP; b.vx = speed;
    ease(b.y, b.vy, b.rate); b.uy = (at - b.y) / STEP; b.vy = speed;
    ease(b.a - b.up, b.va, b.rate); b.ua = (at + b.up - b.a) / STEP; b.va = speed;
  }

  // Two letters: for each pair of shapes, the side that comes nearest to parting them, and the points of the other that lie along it
  private meet(a: Body, b: Body, out: Contact[]) {
    const near = 10, first = out.length;
    if (a.l > b.r + near || b.l > a.r + near || a.t > b.b + near || b.t > a.b + near) return;
    for (const p of a.solids) for (const q of b.solids) {
      let best = -Infinity, side = 0, flip = false;
      for (const f of [false, true]) {
        const s = f ? q : p, o = f ? p : q;
        for (let m = 0; m < s.n && best < near; m++) {
          let d = Infinity;
          for (let h = 0; h < o.n; h++) d = Math.min(d, (o.X[h] - s.X[m]) * s.NX[m] + (o.Y[h] - s.Y[m]) * s.NY[m]);
          if (d > best + (f ? 0.01 : 0)) { best = d; side = m; flip = f; }
        }
      }
      if (best >= near) continue;
      const s = flip ? q : p, o = flip ? p : q, nx = s.NX[side], ny = s.NY[side], next = (side + 1) % s.n;
      let facing = 0, low = Infinity;
      for (let h = 0; h < o.n; h++) { const d = o.NX[h] * nx + o.NY[h] * ny; if (d < low) { low = d; facing = h; } }
      const e = (facing + 1) % o.n, long = Math.hypot(s.X[next] - s.X[side], s.Y[next] - s.Y[side]);
      const along = (x: number, y: number) => (y - s.Y[side]) * nx - (x - s.X[side]) * ny; // from this corner towards the next
      const u0 = along(o.X[facing], o.Y[facing]), u1 = along(o.X[e], o.Y[e]);
      for (const end of [0, 1]) {
        // This end of the facing side, cut to the length of the side it faces
        const u = clamp(end ? u1 : u0, 0, long), k = u0 === u1 ? end : clamp((u - u0) / (u1 - u0), 0, 1);
        const x = o.X[facing] + (o.X[e] - o.X[facing]) * k, y = o.Y[facing] + (o.Y[e] - o.Y[facing]) * k;
        const gap = (x - s.X[side]) * nx + (y - s.Y[side]) * ny;
        if (gap < near) this.touch(out, a, b, flip ? -nx : nx, flip ? -ny : ny, x - (nx * gap) / 2, y - (ny * gap) / 2, gap, 0.1);
      }
    }
    for (let n = first; n < out.length; n++) out[n].most /= out.length - first; // the limit is for the letter, however many points it touches at
  }

  // The edge of the page: a thrown letter knocks against it and loses half its speed
  private edges(b: Body, out: Contact[]) {
    if (b.l > 10 && b.t > 10 && b.r < this.W - 10 && b.b < this.H - 10) return;
    for (const [nx, ny, d] of [[1, 0, 0], [-1, 0, this.W], [0, 1, 0], [0, -1, this.H]]) {
      let gap = 10, x = 0, y = 0;
      for (const s of b.solids) for (let m = 0; m < s.n; m++) { const g = s.X[m] * nx + s.Y[m] * ny + d; if (g < gap) { gap = g; x = s.X[m]; y = s.Y[m]; } }
      if (gap < 10) this.touch(out, null, b, nx, ny, x, y, Math.max(gap, 0), 0.5);
    }
  }

  // Note a contact: pushing b away from a (or from the edge of the page) along n, at one point
  private touch(out: Contact[], a: Body | null, b: Body, nx: number, ny: number, x: number, y: number, gap: number, bounce: number) {
    const rb = (x - b.tx) * ny - (y - b.ty) * nx, ra = a ? (x - a.tx) * ny - (y - a.ty) * nx : 0;
    const k = b.im + b.ii * rb * rb + (a ? a.im + a.ii * ra * ra : 0);
    if (!k) return;
    const meeting = -(b.vx * nx + b.vy * ny + b.va * rb - (a ? a.vx * nx + a.vy * ny + a.va * ra : 0));
    // They may close the gap in this step and no more; if they overlap, they part. Pushed as hard as its own pull home at the limit, a letter gives no further
    const light = !a || a.im === 0 || b.im > a.im ? b : a, most = a ? this.hard * light.mass * light.rate ** 2 * GIVE * this.unit * STEP : Infinity;
    out.push({ a, b, nx, ny, x, y, ra, rb, k, want: gap > 0 ? -gap / STEP : Math.min(-gap * 40, 1200), live: gap <= 0.3, back: meeting > 150 ? bounce * meeting : 0, most, pu: 0, pv: 0, pt: 0 });
  }

  // Settle all contacts together, a few times over: first where the letters go in this step, then the speed they leave with
  private solve(list: Contact[], held?: Body) {
    for (let n = 0; n < 6; n++) for (const c of list) {
      const { a, b, nx, ny, ra, rb } = c;
      const was = c.pu, u = b.ux * nx + b.uy * ny + b.ua * rb - (a ? a.ux * nx + a.uy * ny + a.ua * ra : 0);
      c.pu = clamp(was + (c.want - u) / c.k, 0, c.most);
      const j = c.pu - was;
      b.ux += j * nx * b.im; b.uy += j * ny * b.im; b.ua += j * rb * b.ii;
      if (a) { a.ux -= j * nx * a.im; a.uy -= j * ny * a.im; a.ua -= j * ra * a.ii; }
      if (c.pu > 0) c.live = true;
    }
    for (let n = 0; n < 6; n++) for (const c of list) {
      if (!c.live) continue;
      const { a, b, nx, ny, ra, rb } = c;
      const was = c.pv, v = b.vx * nx + b.vy * ny + b.va * rb - (a ? a.vx * nx + a.vy * ny + a.va * ra : 0);
      c.pv = clamp(was + (c.back - v) / c.k, 0, c.most);
      const j = c.pv - was;
      b.vx += j * nx * b.im; b.vy += j * ny * b.im; b.va += j * rb * b.ii;
      if (a) { a.vx -= j * nx * a.im; a.vy -= j * ny * a.im; a.va -= j * ra * a.ii; }
      // Friction, along the edge
      const qb = (c.x - b.tx) * -nx - (c.y - b.ty) * ny, qa = a ? (c.x - a.tx) * -nx - (c.y - a.ty) * ny : 0;
      const kt = b.im + b.ii * qb * qb + (a ? a.im + a.ii * qa * qa : 0), rub = b.vx * ny - b.vy * nx + b.va * qb - (a ? a.vx * ny - a.vy * nx + a.va * qa : 0);
      const wt = c.pt, most = 0.25 * c.pv; c.pt = clamp(wt - rub / kt, -most, most); const jt = c.pt - wt;
      b.vx += jt * ny * b.im; b.vy -= jt * nx * b.im; b.va += jt * qb * b.ii;
      if (a) { a.vx -= jt * ny * a.im; a.vy += jt * nx * a.im; a.va -= jt * qa * a.ii; }
    }
    // The word fills the page, with no room sideways: a letter in the way of the held one hops up and over
    if (held) for (const c of list) {
      const o = c.a === held ? c.b : c.b === held ? c.a : null;
      if (o) o.vy -= Math.abs(c.nx) * c.pv * 0.9 * o.im;
    }
    for (const b of this.bodies) b.va = clamp(b.va, -18, 18);
  }

  still() {
    return this.held < 0 && this.hard === 0 && this.bodies.every((b) => !b.on || (!b.flying && Math.hypot(b.x, b.y) < 0.01 && Math.hypot(b.vx, b.vy) < 0.3 && Math.abs(b.a - b.up) * b.reach < 0.01));
  }
  settle() {
    for (const b of this.bodies) Object.assign(b, { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, px: 0, py: 0, pa: 0, up: 0, flying: false, way: null });
  }
}
