/* The letters of the logo as real objects: solid shapes cut from their own outlines, each with its true weight, balance point
   and resistance to turning (lib/letters.ts). No page code here; lib/loose-letters.ts draws it.

   - Held: it hangs from the pointer by the point picked up, on a short stiff spring. It follows the hand closely, swings as the hand
     speeds up and slows down, and gives when another letter is in the way.
   - Contact: solid, both ways. Letters knock, tip and shove each other, and pass the push along the word. The word fills the page, so
     one in the way of the held letter hops up and over it. Nothing slides through the held letter.
   - Let go: it keeps the speed and turn it had. Thrown, it can still knock the others for a moment.
   - Home: every letter out of its place, the one let go and the ones it knocked, has a way home of its own, worked out in full as it sets off
     and then followed exactly (see plan). It carries on with the speed it has, gathers pace gently, slows down more gently still, turns
     upright as it goes, and comes to rest on its line without ever passing it. They set off together and no longer push each other: each
     sees where the others are going and keeps clear of them, by going over the top or a little later.

   Fixed steps of 1/240s, whatever the screen's refresh rate. Distances in pixels, y downwards; angles in radians, clockwise. */
import { LETTERS } from "@/lib/letters";

export const STEP = 1 / 240;
const TAU = Math.PI * 2;
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const HOLD = 1000, SLACK = 50, LEAD = 0.7; // the hand: a spring and its damping, from the pointer to the point picked up, and how much of the hand's speed the letter takes on at once
const REACH = 380; // stretched further than this, in the artwork's units, the spring pulls no harder
const UPRIGHT = 90, SWING = 8, LEVER = 0.5; // in the hand: how firmly it is held upright, how soon a swing dies, and how much of a pull or a knock turns it
const KNOCK = 0.42, RUB = 0.2; // two letters meeting: how much of the knock bounces back, and the friction between them
const HOP = 0.9, ASIDE = 0.6, SPRY = 7000; // how much of a push from the side lifts a letter up and over, and of a push from above moves it along; and how fast it may go by that, in the artwork's units a second
const FAST = 12000; // no letter goes faster than this, in the artwork's units a second
const GIVE = 200, PART = 400; // letters that lie across each other: how firmly they part as one is picked up, and how fast, in pixels a second
const PULL = 12; // pressed against the held letter, or brushed by the mouse, how briskly a letter comes back, per second, for one of average weight
const TALL = 530; // a letter's height, in the artwork's units
const DRAG = 12, LEAN = 16, TIP = 60; // knocked clear of the hand: how soon a letter slows, per second, how heavily it leans towards home, in letters' heights a second, a second, and how firmly it rights itself
const PAUSE = 0.06, AGAIN = 0.04; // and how long before it sets off for home; if the held letter is in its way, it looks again after this
const FLIGHT = 0.15, AIR = 3, BRAKE = 30; // thrown: how long it flies at most before it turns for home, how soon it slows, and how hard it brakes for the edge of the page, in heights a second, a second

const upright = (b: Body) => (b.up = TAU * Math.round(b.a / TAU)); // the nearest way up, however often it has turned

// One step of a critically damped pull to 0, solved exactly: from rest it cannot pass 0, whatever the rate
let at = 0, speed = 0;
const ease = (x: number, v: number, rate: number) => {
  const e = Math.exp(-rate * STEP), c = v + rate * x;
  at = (x + c * STEP) * e; speed = (v - rate * c * STEP) * e;
};

// The way home takes a set time, T, and k is how far through it is. Speed along it rises and falls once: gentle to set off, gentler still to land.
// This is what is left of the way: exactly 0 at the end, with speed, push and jolt all 0 there too, and never less than 0 before it
const left = (k: number) => (k >= 1 ? 0 : k <= 0 ? 1 : (1 - k) ** 4 * (1 + 4 * k + 5 * k * k));
// The speed a letter has when it sets off carries it on, less and less, until it is drawn back: this far at most, for its speed and the time C it lasts
const coast = (t: number, C: number) => (t < C ? t * (1 - t / C) ** 5 * (1 + (3 * t) / C) : 0), GLIDE = 0.1054;
// A curve through the air, by the five points that shape it. The sixth is home, 0
const bend = (p: number[], u: number) => { const w = 1 - u, w2 = w * w, u2 = u * u; return w * (w2 * w2 * p[0] + 5 * w2 * w * u * p[1] + 10 * w2 * u2 * p[2] + 10 * w * u2 * u * p[3] + 5 * u2 * u2 * p[4]); };
type Way = { t: number; wait: number; T: number; C: number; x: number[]; y: number[]; vx: number; vy: number; a: number; va: number };
type Place = { x: number; y: number; a: number };
const follow = (w: Way, t: number, out: Place) => {
  const u = 1 - left((t - w.wait) / w.T), c = coast(t, w.C);
  out.x = bend(w.x, u) + w.vx * c; out.y = bend(w.y, u) + w.vy * c;
  out.a = w.a * left((t - w.wait) / (w.T * LEVEL)) + w.va * coast(t, (w.wait + w.T) * LEVEL);
  return out;
};
const here: Place = { x: 0, y: 0, a: 0 }, there: Place = { x: 0, y: 0, a: 0 };
const QUICK = 0.4, SLOW = 0.36, LEVEL = 0.82; // T: this many seconds, and this many for the square root of the distance; and how far through it the letter is upright

// What a letter can choose from: how high to go over the others, in heights, and to swing out to the side first; how much longer to take; and how long to wait
const LIFTS = [0, 0.3, 0.6, 0.9, 1.2, 1.55, 2, 2.5], SWINGS = [0, -0.6, 0.6], SLOWER = [1, 1.3], WAITS = [0, 0.1, 0.22, 0.36, 0.5];
// What that costs: running into another letter, being thrown about, and time. The one let go goes over the others; the others would sooner wait than hop
type Price = { clear: number; effort: number; time: number };
const LET_GO: Price = { clear: 4, effort: 1, time: 20 }, KNOCKED: Price = { clear: 2, effort: 3, time: 15 };
const BEAT = 0.05, AHEAD = 32; // they look this far ahead: so many beats, of so many seconds
const BRIM = 0.25; // let go at the edge of the page, it may drift this much further out as it slows, in heights
const SLIM = 14; // the circles they are judged by are a little larger than the letters, in the artwork's units

// A convex shape, clockwise: corners and each side's outward normal, as cut and as it lies on the page now
type Solid = { n: number; x: number[]; y: number[]; nx: number[]; ny: number[]; X: number[]; Y: number[]; NX: number[]; NY: number[] };

export type Body = {
  on: boolean; line: number; // line 2 is there only in the lockup
  mass: number; k2: number; rate: number; reach: number; solids: Solid[]; dots: number[][]; // dots: the shape roughly, as circles, to plan by: where from its balance point, and how large
  hx: number; hy: number; // where its balance point belongs on the page
  ox: number; oy: number; // from there to the middle of its box, which the styles turn it about
  left: number; right: number; top: number; bottom: number; // the space it fills at home
  x: number; y: number; a: number; // away from home, and turned
  vx: number; vy: number; va: number;
  px: number; py: number; pa: number; // a step ago, to draw between steps
  ux: number; uy: number; ua: number; // how it moves in this step
  wx: number; wy: number; wa: number; // how it was moving when the step began
  up: number; // the way up it is turning towards: whole turns
  flying: boolean; air: number; // in the air, for how many seconds more
  loose: boolean; idle: number; // knocked out of its place, and how long ago the hand last touched it, directly or through others
  way: Way | null; // on its way home
  l: number; r: number; t: number; b: number; // the space it fills now
  tx: number; ty: number; im: number; ii: number; // for contact: the point it turns about, and how easily it moves and turns
};
type Contact = { a: Body | null; b: Body; nx: number; ny: number; x: number; y: number; ra: number; rb: number; k: number; want: number; live: boolean; back: number; most: number; pu: number; pv: number; pt: number };

export class Letters {
  bodies: Body[] = LETTERS.map((l) => ({
    on: true, line: l.line, mass: l.mass, k2: 1, rate: PULL * Math.pow(l.mass, -0.16), reach: 0, solids: [], dots: [], hx: 0, hy: 0, ox: 0, oy: 0, left: 0, right: 0, top: 0, bottom: 0,
    x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, px: 0, py: 0, pa: 0, ux: 0, uy: 0, ua: 0, wx: 0, wy: 0, wa: 0, up: 0, flying: false, air: 0, loose: false, idle: 0, way: null, l: 0, r: 0, t: 0, b: 0, tx: 0, ty: 0, im: 0, ii: 0,
  }));
  held = -1;
  target = { x: 0, y: 0 }; // the pointer
  private grip = { x: 0, y: 0 }; // where the letter is held, from its balance point
  private hand = { x: 0, y: 0, vx: 0, vy: 0 }; // the pointer step by step, and its speed, smoothed over two hundredths of a second
  private hard = 0; // how solid the letters are to each other. It comes on in a moment as one is picked up, in case it lies across another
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
      b.dots = l.solid.flatMap((p) => {
        const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, size = clamp(Math.min(w, h), 100, 270), nx = Math.round(w / size) || 1, ny = Math.round(h / size) || 1, out: number[][] = [];
        for (let n = 0; n < nx; n++) for (let m = 0; m < ny; m++) {
          const x = x0 + ((n + 0.5) * w) / nx, y = y0 + ((m + 0.5) * h) / ny;
          if (p.every((q, i) => { const o = p[(i + 1) % p.length]; return (o[0] - q[0]) * (y - q[1]) - (o[1] - q[1]) * (x - q[0]) > 0; })) out.push([x * unit, y * unit, size * 0.52 * unit]);
        }
        return out;
      });
      b.reach = Math.max(...b.solids.flatMap((s) => s.x.map((x, m) => Math.hypot(x, s.y[m]))));
    });
  }

  // Is this point on the letter
  touches(i: number, x: number, y: number) {
    this.place(this.bodies[i]);
    return this.bodies[i].solids.some((s) => s.X.every((X, m) => (x - X) * s.NX[m] + (y - s.Y[m]) * s.NY[m] < 0));
  }

  // Take hold of a letter at a point
  grab(i: number, x: number, y: number) {
    const b = this.bodies[i], c = Math.cos(b.a), s = Math.sin(b.a), rx = b.hx + b.x - x, ry = b.hy + b.y - y;
    this.grip = { x: -(c * rx + s * ry), y: -(c * ry - s * rx) };
    this.target = { x, y };
    this.hand = { x, y, vx: 0, vy: 0 };
    this.held = i; b.way = null; b.flying = b.loose = false;
  }

  // Let go. The faster it is thrown the longer it flies before it turns for home, unless it is thrown at its own gap: then it goes straight in
  drop(gently = false) {
    const b = this.bodies[this.held];
    if (!b) return;
    if (gently) b.vx = b.vy = b.va = 0;
    b.va = clamp(b.va, -16, 16);
    const v = Math.hypot(b.vx, b.vy), k = Math.min(1, 4200 / (v || 1)), thrown = clamp((v - 250) / 1700, 0, 1), t = -b.y / b.vy;
    b.vx *= k; b.vy *= k;
    const aimed = b.y * b.vy < 0 && t < 0.5 && Math.abs(b.x + b.vx * t) < (b.right - b.left) / 2;
    this.held = -1;
    if (thrown && !aimed) this.release(b, thrown * FLIGHT);
    else this.leave(b);
  }

  // Send a letter home after a time in the air
  release(b: Body, air: number) { b.flying = true; b.air = air; b.way = null; b.loose = false; }

  // It sets off for home, and with it the letters it leaves behind, the nearest first. Each sees where the ones before it are going; then they all look once more
  private leave(b: Body) {
    b.flying = false; b.loose = true;
    const rest = this.held >= 0 ? [] : this.bodies.filter((o) => o.on && o.loose && o !== b).sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y)), seen = new Map<Body, number[][]>();
    for (let n = 0; n < (rest.length ? 2 : 1); n++) { this.plan(b, LET_GO, seen); for (const o of rest) this.plan(o, KNOCKED, seen); }
  }

  // Where a letter will be at each beat from now: its balance point, then its circles. On its way, or hanging in the air, and then going home as well
  private ahead(o: Body) {
    const list: number[][] = [];
    for (let n = 1; n <= AHEAD; n++) {
      const t = n * BEAT;
      if (o.way) follow(o.way, o.way.t + t, there);
      else {
        const air = o.flying ? o.air : 0, k = o.flying || o.loose ? left((t - air) / 0.8) : 1, fly = Math.min(t, air);
        there.x = (o.x + o.vx * fly) * k; there.y = (o.y + o.vy * fly) * k; there.a = o.a * k;
      }
      const c = Math.cos(there.a), s = Math.sin(there.a), X = o.hx + there.x, Y = o.hy + there.y, spots = [X, Y];
      for (const [x, y] of o.dots) spots.push(X + c * x - s * y, Y + s * x + c * y);
      list.push(spots);
    }
    return list;
  }

  // One way home: over the others by so many heights, swinging out by so many, taking so much longer, after waiting so long
  private way(b: Body, lift: number, swing: number, slower: number, wait: number): Way {
    const { x, y, vx, vy } = b, tall = TALL * this.unit, high = -lift * tall, over = Math.min(1, lift / 0.6), low = b.b > b.top + 0.3 * tall; // low: down among the others, it comes up before it goes across
    const above = (k: number, h: number) => mix(k * y, Math.min(k * y, h), over); // already higher than it needs to be, it only falls
    const w: Way = { t: 0, wait, T: 0, C: 0, vx, vy, a: b.a - b.up, va: b.va,
      x: [x, mix(0.8 * x, (low ? x : 0.8 * x) + swing * tall, over), mix(0.6, 0.5, over) * x, 0.4 * (1 - over) * x, 0.2 * (1 - over) * x],
      y: [y, above(0.8, mix(y, high, 0.6)), above(0.6, high), above(0.4, high), above(0.2, 0.85 * high)] };
    let far = 0.35 * (Math.hypot(vx, vy) + Math.abs(w.a) * b.reach), px = x, py = y;
    for (let n = 1; n <= 8; n++) { const qx = bend(w.x, n / 8), qy = bend(w.y, n / 8); far += Math.hypot(qx - px, qy - py); px = qx; py = qy; }
    w.T = slower * (QUICK + SLOW * Math.sqrt(far / (258 * this.unit ** 0.3))) * Math.pow(b.mass, 0.08); // smaller letters are a little quicker over the same distance
    // Coming in fast, it takes less time; and its own speed lasts no longer than it can without carrying it past its place, or off the page
    const short = (d: number, v: number) => (d * v < 0 ? Math.abs((6.4 * d) / v) : Infinity), room = (d: number, v: number) => Math.max(BRIM * tall, d) / (GLIDE * Math.abs(v) + 1);
    if (!lift && Math.abs(y) > 0.3 * tall) w.T = Math.min(w.T, Math.max(0.5 * w.T, short(y, vy)));
    w.C = Math.max(0.12, Math.min(w.T + wait, short(x, vx), lift ? Infinity : short(y, vy), room(vx > 0 ? this.W - b.r : b.l, vx), room(vy > 0 ? this.H - b.b : b.t, vy)));
    if (x * vx < 0) for (let n = 1; n < 16 && w.C > 0.12; n++) { follow(w, (n / 16) * w.C, here); if (here.x * x < 0 && Math.abs(here.x) > 0.1) { w.C *= 0.85; n = 0; } }
    return w;
  }

  // Work out the whole way home from where the letter is and how it is moving: of all it could take, the one that costs least. False: the held letter is in the way, so it stays
  private plan(b: Body, price: Price, seen = new Map<Body, number[][]>()) {
    this.place(b);
    // It comes to rest the way up its own spin is carrying it. Turning slowly, that is the nearest
    const dir = b.va < 0 ? -1 : 1; b.up = TAU * dir * Math.round((dir * b.a + Math.min(Math.abs(b.va) * 0.16, 2.6)) / TAU);
    const others = this.bodies.filter((o) => o !== b && o.on), spots = others.map((o) => seen.get(o) ?? (seen.set(o, this.ahead(o)), seen.get(o)!));
    const held = others.indexOf(this.bodies[this.held]), mine = b.dots.map(() => [0, 0]), tall = TALL * this.unit, slim = SLIM * this.unit, beat = BEAT / this.unit;
    // The page, and as much further out as it is now, and a little more
    let L = 0, R = this.W, T = 0, B = this.H;
    const c = Math.cos(b.a), s = Math.sin(b.a), brim = 2 * BRIM * tall;
    for (const [p, q, r] of b.dots) { const px = b.hx + b.x + c * p - s * q, py = b.hy + b.y + s * p + c * q; L = Math.min(L, px - r - brim); R = Math.max(R, px + r + brim); T = Math.min(T, py - r - brim); B = Math.max(B, py + r + brim); }
    let best: Way | null = null, least = Infinity, blocked = 0, shut = 0, struck = 0;
    const cost = (w: Way) => {
      let sum = price.time * (w.wait + w.T), { x, y, vx, vy } = b;
      blocked = struck = 0;
      for (let n = 0; n < AHEAD && n * BEAT < (w.wait + w.T) * 0.9 && sum < least; n++) {
        follow(w, (n + 1) * BEAT, here);
        const ux = (here.x - x) / BEAT, uy = (here.y - y) / BEAT;
        sum += (Math.hypot(ux - vx, uy - vy) / tall) * price.effort;
        vx = ux; vy = uy; x = here.x; y = here.y;
        const c = Math.cos(here.a), s = Math.sin(here.a), X = b.hx + x, Y = b.hy + y;
        b.dots.forEach(([p, q, r], m) => {
          const px = (mine[m][0] = X + c * p - s * q), py = (mine[m][1] = Y + s * p + c * q);
          sum += Math.max(0, L - px + r, px + r - R, T - py + r, py + r - B) * beat * 2;
        });
        for (let o = 0; o < others.length; o++) {
          const spot = spots[o][n], dots = others[o].dots, near = b.reach + others[o].reach, dx = spot[0] - X, dy = spot[1] - Y;
          if (dx * dx + dy * dy > near * near) continue;
          let into = 0;
          for (let h = 0; h < dots.length; h++) for (let m = 0; m < mine.length; m++) {
            const gap = dots[h][2] + b.dots[m][2] - slim, ex = spot[2 + h * 2] - mine[m][0], ey = spot[3 + h * 2] - mine[m][1], d = ex * ex + ey * ey;
            if (d < gap * gap) into += gap - Math.sqrt(d);
          }
          sum += into * beat * price.clear; struck += into; if (o === held) blocked += into * beat;
        }
      }
      return sum;
    };
    const attempt = (w: Way) => { const c = cost(w); if (c < least) { best = w; least = c; shut = blocked; } };
    if (b.way) { attempt(b.way); if (!struck) return true; }
    const top = price === LET_GO ? 9 : 0.7 + (1.5 * Math.hypot(b.x, b.y)) / tall; // near home there is no need to go high
    for (const wait of price === LET_GO ? [0] : WAITS) for (const slower of price === LET_GO ? [1] : SLOWER) for (const lift of LIFTS) if (lift < top && price.time * (wait + QUICK * slower) < least) for (const swing of price === LET_GO && lift ? SWINGS : [0]) attempt(this.way(b, lift, swing, slower, wait));
    if (shut > 0.5) return false;
    b.way = best; b.loose = false; seen.delete(b);
    return true;
  }

  // A push at one point: it moves the letter and turns it. One on its way home is left alone
  nudge(i: number, x: number, y: number, dvx: number, dvy: number) {
    if (this.bodies[i].way || this.bodies[i].flying || this.bodies[i].loose) return;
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

  // Where to draw a letter: how far the middle of its box is from home, and its turn
  pose(i: number, k: number) {
    const b = this.bodies[i], w = b.way;
    let x = b.px + (b.x - b.px) * k, y = b.py + (b.y - b.py) * k, a = b.pa + (b.a - b.pa) * k;
    if (w && w.t > 0) { follow(w, w.t - STEP + k * STEP, here); x = here.x; y = here.y; a = here.a + b.up; }
    const c = Math.cos(a), s = Math.sin(a);
    return { x: x + c * b.ox - s * b.oy - b.ox, y: y + s * b.ox + c * b.oy - b.oy, a: a - b.up };
  }

  private step(walls: boolean, handX: number, handY: number) {
    const held = this.bodies[this.held], on = this.bodies.filter((b) => b.on), thrown = (b: Body) => walls && b.flying, solid = (b: Body) => b === held || b.loose || thrown(b);
    this.hard = held ? Math.min(1, this.hard + STEP * 14) : on.some(thrown) ? this.hard : 0;
    for (const b of on) {
      b.px = b.x; b.py = b.y; b.pa = b.a;
      b.wx = b.vx; b.wy = b.vy; b.wa = b.va;
      this.place(b);
      b.tx = b.hx + b.x; b.ty = b.hy + b.y; b.im = 1 / b.mass; b.ii = b.im / b.k2;
      if (b === held) { this.swing(b, handX, handY); continue; }
      if (b.flying && (b.air -= STEP) <= 0) {
        if (walls) this.leave(b);
        else { b.flying = false; b.way = this.way(b, 0, 0, 1.1, 0); } // on the way in they take a little longer, and start from chosen places, with nothing to avoid
      } else if (b.loose && b.idle > PAUSE && !this.plan(b, KNOCKED)) b.idle -= AGAIN;
      if (b.flying) this.fly(b, walls);
      else if (b.way) this.fall(b, b.way);
      else if (b.loose && b.idle) this.lean(b);
      else this.back(b, b.loose);
    }
    // One that is loose, held or thrown is solid to the others. Once they are all on their way, they pass each other
    const contacts: Contact[] = [];
    if (this.hard > 0) for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) if (solid(on[i]) || solid(on[j])) this.meet(on[i], on[j], contacts);
    if (walls) for (const b of on) if (b !== held && solid(b)) this.edges(b, contacts);
    if (contacts.length) this.solve(contacts, held);
    // A letter that is touched comes loose, and stays while the hand pushes it, or a letter that was thrown, directly or through others
    const pushed = new Set(on.filter((b) => b === held || thrown(b)));
    for (const { a, b, live } of contacts) if (a && live) for (const o of [a, b]) if (!pushed.has(o) && !o.loose) { o.loose = true; o.idle = 0; o.way = null; }
    for (let more = true; more; ) { more = false; for (const { a, b, live } of contacts) if (a && live && pushed.has(a) !== pushed.has(b)) { pushed.add(a); pushed.add(b); more = true; } }
    for (const b of on) {
      b.idle = pushed.has(b) ? 0 : b.idle + STEP;
      b.x += b.ux * STEP; b.y += b.uy * STEP; b.a += b.ua * STEP;
      if (walls && b !== held && solid(b)) this.keep(b);
    }
  }

  // No part of a letter passes the edge of the page, or goes further past it than where it was let go
  private keep(b: Body) {
    const { l, r, t, b: low } = b;
    this.place(b);
    b.x += Math.max(0, Math.min(0, l) - b.l) - Math.max(0, b.r - Math.max(this.W, r));
    b.y += Math.max(0, Math.min(0, t) - b.t) - Math.max(0, b.b - Math.max(this.H, low));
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

  // In the hand: the spring pulls the letter along by the point it was picked up by, and swings it. Its damping is towards the hand's own speed, so it hardly trails
  private swing(b: Body, handX: number, handY: number) {
    const { grip, hand } = this, c = Math.cos(b.a), s = Math.sin(b.a), gx = c * grip.x - s * grip.y, gy = s * grip.x + c * grip.y;
    hand.vx += ((handX - hand.x) / STEP - hand.vx) * STEP * 50; hand.vy += ((handY - hand.y) / STEP - hand.vy) * STEP * 50;
    hand.x = handX; hand.y = handY;
    const dx = handX - b.hx - b.x - gx, dy = handY - b.hy - b.y - gy, pull = HOLD * Math.min(1, (REACH * this.unit) / (Math.hypot(dx, dy) || 1));
    const ax = dx * pull - (b.vx - b.va * gy - hand.vx * LEAD) * SLACK, ay = dy * pull - (b.vy + b.va * gx - hand.vy * LEAD) * SLACK;
    b.vx += ax * STEP; b.vy += ay * STEP;
    b.va += (((gx * ay - gy * ax) / b.k2) * LEVER - (b.a - upright(b)) * UPRIGHT - b.va * SWING) * STEP;
    b.ux = b.vx; b.uy = b.vy; b.ua = b.va; b.ii *= LEVER;
  }

  // Thrown: it flies on, more and more slowly, and brakes in time for the edge of the page. Before it arrives it only hangs there, drifting
  private fly(b: Body, walls: boolean) {
    const drag = 1 - (walls ? AIR : 0.5) * STEP, most = BRAKE * TALL * this.unit;
    b.vx *= drag; b.vy *= drag; b.va *= drag;
    const brake = (v: number, room: number) => { const need = (v * v) / (2 * Math.max(room, 4)); return v > 0 && need > most ? Math.max(0, v - need * STEP) : v; };
    if (walls) { b.vx = -brake(-brake(b.vx, this.W - b.r), b.l); b.vy = -brake(-brake(b.vy, this.H - b.b), b.t); }
    b.ux = b.vx; b.uy = b.vy; b.ua = b.va;
  }

  // On the way home: along the curve, to the very end
  private fall(b: Body, w: Way) {
    follow(w, (w.t += STEP), here);
    b.vx = b.ux = (here.x - b.x) / STEP; b.vy = b.uy = (here.y - b.y) / STEP; b.va = b.ua = (here.a + b.up - b.a) / STEP;
    if (w.t > w.wait + w.T + STEP) Object.assign(b, { way: null, x: 0, y: 0, a: b.up, vx: 0, vy: 0, va: 0, ux: 0, uy: 0, ua: 0 });
  }

  // Knocked clear of the hand: it goes where it was knocked, soon slows, and leans towards home
  private lean(b: Body) {
    const drag = 1 - DRAG * STEP, k = ((LEAN * TALL * this.unit) / (Math.hypot(b.x, b.y) + 30 * this.unit)) * STEP;
    b.ux = b.vx = b.vx * drag - k * b.x; b.uy = b.vy = b.vy * drag - k * b.y;
    b.ua = b.va = b.va * drag - TIP * (b.a - upright(b)) * STEP;
  }

  // Brushed by the mouse, or pressed against the held letter: pulled straight back, critically damped, so it comes to rest on its line without passing it. Pushed, it gives way more freely than it returns
  private back(b: Body, pushed: boolean) {
    const w = b.rate, turn = b.a - upright(b), soft = 1 - w * STEP;
    if (pushed && b.x * b.vx + b.y * b.vy > 0) { b.ux = b.vx = b.vx * soft - w * w * b.x * STEP; b.uy = b.vy = b.vy * soft - w * w * b.y * STEP; }
    else { ease(b.x, b.vx, w); b.ux = (at - b.x) / STEP; b.vx = speed; ease(b.y, b.vy, w); b.uy = (at - b.y) / STEP; b.vy = speed; }
    if (pushed && turn * b.va > 0) b.ua = b.va = b.va * soft - w * w * turn * STEP;
    else { ease(turn, b.va, w); b.ua = (at - turn) / STEP; b.va = speed; }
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
        if (gap < near) this.touch(out, a, b, flip ? -nx : nx, flip ? -ny : ny, x - (nx * gap) / 2, y - (ny * gap) / 2, gap, KNOCK);
      }
    }
    for (let n = first; n < out.length; n++) out[n].most /= out.length - first; // the limit is for the letter, however many points it touches at
  }

  // The edge of the page: a letter knocked against it loses half its speed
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
    // They bounce by the speed they met at, not by what has pulled them together in this step: so letters that lean on each other lie still
    const meeting = -(b.wx * nx + b.wy * ny + b.wa * rb - (a ? a.wx * nx + a.wy * ny + a.wa * ra : 0));
    // They may close the gap in this step and no more; if they overlap, they part. Just picked up, a letter that lies across another parts from it gently
    const light = !a || b.im > a.im ? b : a, soft = a && this.hard < 1;
    const most = soft ? Math.min(1, this.hard) * light.mass * light.rate ** 2 * GIVE * this.unit * STEP : Infinity;
    out.push({ a, b, nx, ny, x, y, ra, rb, k, want: gap > 0 ? -gap / STEP : Math.min(-gap * 40, a && a !== this.bodies[this.held] && b !== this.bodies[this.held] ? PART : 1200), live: gap <= 0.3, back: meeting > 150 ? bounce * meeting : 0, most, pu: 0, pv: 0, pt: 0 });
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
      const wt = c.pt, most = RUB * c.pv; c.pt = clamp(wt - rub / kt, -most, most); const jt = c.pt - wt;
      b.vx += jt * ny * b.im; b.vy -= jt * nx * b.im; b.va += jt * qb * b.ii;
      if (a) { a.vx -= jt * ny * a.im; a.vy += jt * nx * a.im; a.va -= jt * qa * a.ii; }
    }
    // There is no room to be pushed into, so a letter in the way of the held one hops up and over it. Of two others that have changed places,
    // the one further from home goes over. Pressed from above, a letter moves along to the gap the held one has left
    for (const { a, b, nx, ny, pv } of list) {
      if (!a || !pv) continue;
      const passed = a.line === b.line && (a.hx - b.hx) * (a.tx - b.tx) < 0;
      const o = a === held ? b : b === held ? a : !passed ? null : Math.hypot(a.x, a.y) > Math.hypot(b.x, b.y) ? a : b;
      if (!o) continue;
      const most = SPRY * this.unit, push = pv * o.im;
      if (o.vy > -most) o.vy = Math.max(-most, o.vy - Math.abs(nx) * push * HOP);
      if (a !== held && b !== held) continue;
      const side = Math.sign(a.line === b.line ? held!.hx - o.hx : o.tx - held!.tx), along = o.vx * side;
      if (along < most) o.vx = side * Math.min(most, along + Math.max(0, o === b ? ny : -ny) * push * ASIDE);
    }
    for (const b of this.bodies) {
      const v = Math.hypot(b.vx, b.vy), k = Math.min(1, (FAST * this.unit) / (v || 1));
      b.vx *= k; b.vy *= k; b.va = clamp(b.va, -18, 18);
    }
  }

  still() {
    return this.held < 0 && this.hard === 0 && this.bodies.every((b) => !b.on || (!b.flying && Math.hypot(b.x, b.y) < 0.01 && Math.hypot(b.vx, b.vy) < 0.3 && Math.abs(b.a - b.up) * b.reach < 0.01));
  }
  settle() {
    for (const b of this.bodies) Object.assign(b, { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0, px: 0, py: 0, pa: 0, up: 0, flying: false, loose: false, idle: 0, way: null });
  }
}
