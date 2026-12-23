/* The letters of the logo as real objects: each has a weight, turns about its centre, and touches the others along its
   actual strokes (the circles in lib/letters.ts). No page code here; lib/loose-letters.ts draws it.

   - Home: a spring pulls each letter to its place in the master, upright. Heavier letters are slower.
   - Pull: how much of that spring is on, 0 to 1. A letter sets off gently as it comes on, and flies freely while it is off.
   - Held: the letter hangs from the exact point where it was picked up, so it swings when it is moved.
   - Contact: letters push each other only while one is held, and for a moment after. Then they pass, so none gets stuck.

   Fixed steps of 1/240s, whatever the screen's refresh rate. Distances in pixels, angles in radians. */
import { LETTERS } from "@/lib/letters";

export const STEP = 1 / 240;
const TAU = Math.PI * 2;
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const smooth = (t: number) => t * t * (3 - 2 * t);

export type Body = {
  on: boolean; // line 2 is there only in the lockup
  hx: number; hy: number; // where its centre belongs on the page
  x: number; y: number; a: number; // away from there, and turned
  vx: number; vy: number; va: number;
  px: number; py: number; pa: number; // a step ago, to draw between steps
  mass: number; spin: number; // spin: turning inertia per unit of mass
  reach: number; core: number; dots: number[][]; // reach: its furthest point. core: how near another letter may come to its middle
  speed: number; // the home spring's own rate
  wait: number; ramp: number; pull: number;
  damp: number; // 1 lands without a trace of overshoot, less lets it swing past
};

export class Letters {
  bodies: Body[] = LETTERS.map((l) => {
    const mass = l.dots.reduce((n, d) => n + d[2] * d[2], 0) / 90000;
    return { on: true, hx: 0, hy: 0, x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, px: 0, py: 0, pa: 0, mass, spin: 1, reach: 0, core: 0, dots: [], speed: 10.5 * Math.pow(mass, -0.16), wait: 0, ramp: 0.3, pull: 1, damp: 0.76 };
  });
  held = -1;
  target = { x: 0, y: 0 };
  private grip = { x: 0, y: 0 };
  private contact = 0;
  private W = 0;
  private H = 0;

  // The logo's place and size on the page
  fit(left: number, top: number, unit: number, lines: number, W: number, H: number) {
    this.W = W; this.H = H;
    this.bodies.forEach((b, i) => {
      const l = LETTERS[i];
      b.on = l.line <= lines;
      b.hx = left + (l.x + l.w / 2) * unit; b.hy = top + (l.y + l.h / 2) * unit;
      b.spin = ((l.w * unit) ** 2 + (l.h * unit) ** 2) / 12;
      b.dots = l.dots.map(([x, y, r]) => [x * unit, y * unit, r * unit]);
      b.core = Math.min(l.w, l.h) * unit * 0.47;
      b.reach = Math.max(...b.dots.map(([x, y, r]) => Math.hypot(x, y) + r));
    });
  }

  // Is this point on the letter's ink, give or take
  touches(i: number, x: number, y: number, slack: number) {
    const b = this.bodies[i], dx = x - b.hx - b.x, dy = y - b.hy - b.y, c = Math.cos(b.a), s = Math.sin(b.a);
    const lx = c * dx + s * dy, ly = c * dy - s * dx;
    return b.dots.some((d) => Math.hypot(d[0] - lx, d[1] - ly) < d[2] + slack);
  }

  grab(i: number, x: number, y: number) {
    const b = this.bodies[i], dx = x - b.hx - b.x, dy = y - b.hy - b.y, c = Math.cos(b.a), s = Math.sin(b.a);
    this.grip = { x: c * dx + s * dy, y: c * dy - s * dx };
    this.target = { x, y };
    this.held = i;
  }

  // Let go. The faster it is thrown, the longer it flies before the pull home comes back on
  drop() {
    const b = this.bodies[this.held];
    if (!b) return;
    const v = Math.hypot(b.vx, b.vy), k = Math.min(1, 4200 / (v || 1));
    b.vx *= k; b.vy *= k; b.va = clamp(b.va, -16, 16);
    const throwing = clamp((v - 250) / 1700, 0, 1);
    b.pull = 0; b.wait = throwing * 0.3; b.ramp = 0.16 + throwing * 0.55; b.damp = 0.76;
    const turns = Math.round(b.a / TAU) * TAU; // home is the nearest way up, however often it has turned
    b.a -= turns; b.pa -= turns;
    this.held = -1;
  }

  // A push at one point: it moves the letter and turns it
  nudge(i: number, x: number, y: number, dvx: number, dvy: number) {
    const b = this.bodies[i], rx = x - b.hx - b.x, ry = y - b.hy - b.y;
    b.vx += dvx; b.vy += dvy;
    b.va = clamp(b.va + ((rx * dvy - ry * dvx) / b.spin) * 0.5, -5, 5);
  }

  step(walls: boolean) {
    const { bodies, held } = this, dt = STEP;
    this.contact = held >= 0 ? Math.min(1, this.contact + dt * 14) : Math.max(0, this.contact - dt * 1.7);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.on) continue;
      b.px = b.x; b.py = b.y; b.pa = b.a;
      if (i === held) {
        const c = Math.cos(b.a), s = Math.sin(b.a), gx = c * this.grip.x - s * this.grip.y, gy = s * this.grip.x + c * this.grip.y;
        const ax = (this.target.x - b.hx - b.x - gx) * 1000 - (b.vx - b.va * gy) * 50, ay = (this.target.y - b.hy - b.y - gy) * 1000 - (b.vy + b.va * gx) * 50;
        b.vx += ax * dt; b.vy += ay * dt;
        b.va += (((gx * ay - gy * ax) / b.spin) * 0.7 - Math.sin(b.a) * 58 - b.va * 5) * dt;
      } else {
        if (b.wait > 0) b.wait -= dt;
        else if (b.pull < 1) b.pull = Math.min(1, b.pull + dt / b.ramp);
        const p = smooth(b.pull), w = b.speed, air = (1 - p) * 0.5;
        b.vx += (-w * w * p * b.x - (2 * b.damp * w * p + air) * b.vx) * dt;
        b.vy += (-w * w * p * b.y - (2 * b.damp * w * p + air) * b.vy) * dt;
        b.va += (-w * w * p * b.a * 0.92 - (1.9 * b.damp * w * p + air) * b.va) * dt;
      }
    }
    if (this.contact > 0) for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) this.touch(bodies[i], bodies[j]);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.on) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      if (walls && i !== held && (b.pull < 0.6 || this.contact > 0)) this.bounce(b);
    }
  }

  // Two letters meeting: each pair of overlapping circles pushes apart, off-centre pushes turn the letter.
  // Letters are thin and hollow, so their middles are kept apart as well, or a quick one would thread into the next.
  // The word fills the page, with no room sideways: a letter in the way of the held one hops up and over
  private touch(a: Body, b: Body) {
    if (!a.on || !b.on) return;
    const dx = b.hx + b.x - a.hx - a.x, dy = b.hy + b.y - a.hy - a.y;
    const apart = Math.hypot(dx, dy), room = a.core + b.core;
    if (apart > a.reach + b.reach) return;
    const ca = Math.cos(a.a), sa = Math.sin(a.a), cb = Math.cos(b.a), sb = Math.sin(b.a), both = (a.mass * b.mass) / (a.mass + b.mass);
    if (apart < room && apart > 0) {
      const ux = dx / apart, uy = dy / apart, near = Math.max(0, (a.vx - b.vx) * ux + (a.vy - b.vy) * uy);
      const f = both * this.contact * ((room - apart) * 2600 + near * 46) * STEP;
      a.vx -= (f / a.mass) * ux; a.vy -= (f / a.mass) * uy;
      b.vx += (f / b.mass) * ux; b.vy += (f / b.mass) * uy;
      const hop = Math.abs(ux) * f * 0.9;
      if (a === this.bodies[this.held]) b.vy -= hop / b.mass;
      else if (b === this.bodies[this.held]) a.vy -= hop / a.mass;
    }
    for (const [ex, ey, er] of a.dots) {
      const ax = ca * ex - sa * ey, ay = sa * ex + ca * ey;
      if (Math.hypot(ax - dx, ay - dy) > b.reach + er) continue;
      for (const [fx, fy, fr] of b.dots) {
        const bx = cb * fx - sb * fy, by = sb * fx + cb * fy, nx = dx + bx - ax, ny = dy + by - ay, d = Math.hypot(nx, ny), over = er + fr - d;
        if (over <= 0 || d === 0) continue;
        const ux = nx / d, uy = ny / d;
        const near = (b.vx - b.va * by - a.vx + a.va * ay) * ux + (b.vy + b.va * bx - a.vy - a.va * ax) * uy;
        const f = both * this.contact * (Math.min(over, 14) * 5200 + Math.max(0, -near) * 34) * STEP;
        a.vx -= (f / a.mass) * ux; a.vy -= (f / a.mass) * uy; a.va -= ((ax * uy - ay * ux) * f) / a.mass / a.spin;
        b.vx += (f / b.mass) * ux; b.vy += (f / b.mass) * uy; b.va += ((bx * uy - by * ux) * f) / b.mass / b.spin;
      }
    }
    a.va = clamp(a.va, -18, 18); b.va = clamp(b.va, -18, 18);
  }

  // The edge of the page: a thrown letter knocks against it and loses some speed
  private bounce(b: Body) {
    const c = Math.cos(b.a), s = Math.sin(b.a);
    let l = 0, r = 0, t = 0, u = 0;
    for (const [x, y, q] of b.dots) {
      const wx = b.hx + b.x + c * x - s * y, wy = b.hy + b.y + s * x + c * y;
      l = Math.max(l, q - wx); r = Math.max(r, wx + q - this.W); t = Math.max(t, q - wy); u = Math.max(u, wy + q - this.H);
    }
    if (l && b.vx < 0) { b.x += l; b.va += b.vy / 900; b.vx *= -0.5; }
    if (r && b.vx > 0) { b.x -= r; b.va -= b.vy / 900; b.vx *= -0.5; }
    if (t && b.vy < 0) { b.y += t; b.va -= b.vx / 900; b.vy *= -0.5; }
    if (u && b.vy > 0) { b.y -= u; b.va += b.vx / 900; b.vy *= -0.5; }
  }

  still() {
    return this.held < 0 && this.contact === 0 && this.bodies.every((b) => !b.on || (b.pull === 1 && Math.hypot(b.x, b.y) < 0.06 && Math.hypot(b.vx, b.vy) < 1.5 && Math.abs(b.a) < 0.0004));
  }
  settle() {
    for (const b of this.bodies) Object.assign(b, { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, px: 0, py: 0, pa: 0, wait: 0, pull: 1 });
  }
}
