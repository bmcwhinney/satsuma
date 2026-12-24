/* Puts the loose letters on the page: the arrival, the pointer, and the drawing. The movement itself is in lib/letter-physics.ts.

   - Arrival: the construction draws itself while the letters hang loose over the page, then each is drawn home in turn.
   - Pick one up and it hangs from the point it is held by, and knocks the others out of its way; throw it and it flies, and comes back.
   - Brush past with a mouse and they give slightly, which is how people find out they are loose.
   - While any letter is out of place the construction lines show through, as strong as the letter is far from home.

   One clock runs everything, and only while something is moving. With reduced motion there is no arrival and no brushing. */
import { LETTERS, MARK } from "@/lib/letters";
import { Letters, clamp } from "@/lib/letter-physics";

// Where each letter hangs before it goes home: its centre as a share of the page, and its turn in degrees.
// In reading order, high and low by turns, so the word is almost there from the start. Chosen so that no two touch on the way in, whatever the size of the page
const WIDE = [[0.114, 0.398, -19.3], [0.248, 0.209, 14.3], [0.355, 0.472, -23.2], [0.495, 0.224, 20.5], [0.588, 0.628, -11.6], [0.698, 0.19, 8.5], [0.926, 0.492, -20.6]];
const TALL = [
  [0.12, 0.2, -18], [0.25, 0.092, 17.1], [0.367, 0.264, -23.9], [0.481, 0.094, 19.8], [0.594, 0.226, -14], [0.751, 0.165, 13.2], [0.921, 0.081, -21.8],
  [0.131, 0.461, 14.8], [0.271, 0.349, -21.5], [0.437, 0.509, 17.8], [0.58, 0.369, -13.2], [0.71, 0.49, 26], [0.85, 0.39, -17],
];
// When, in seconds: the hang, the gap between one letter setting off and the next, and when the words come in.
// The lockup is set from the bottom up: Studio leads and Satsuma follows it down
const HANG = 0.6, GAP = 0.075, LEAD = 0.2, WORDS = [1.3, 1.5];
const PACE = 0.8; // they come home a little more slowly than one that is let go

export type LooseLetters = { setActive: (on: boolean) => void; ripple: () => void; destroy: () => void };

export function looseLetters(root: HTMLElement, onReady: () => void): LooseLetters {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mark = root.querySelector<HTMLElement>(".mark")!; // the orange one: the white one copies it
  const guides = root.querySelector<HTMLElement>(".guides")!;
  const tag = root.querySelector<HTMLElement>(".readout")!, [tagX, tagY] = tag.children;
  const figure = (n: number) => String(Math.round(n) || 0).replace("-", "\u2212");
  const els = LETTERS.map((_, i) => [...root.querySelectorAll<HTMLElement>(`[data-letter="${i}"]`)]);
  const ghosts = LETTERS.map((_, i) => root.querySelector<SVGElement>(`[data-ghost="${i}"]`)!);
  const world = new Letters(), { bodies } = world;

  let unit = 1, lines = 1, left = 0, top = 0, active = true, arriving = false, raf = 0, last = 0, clock = 0, frames = 0, pointer = -1;
  let glow = 0; // how strongly the construction shows
  const ghost = LETTERS.map(() => 0);
  let ptr = { x: 0, y: 0, t: 0 };
  let cues: { at: number; run: () => void }[] = []; // on the same clock as the movement, so a slow start cannot upset the timing
  const cue = (seconds: number, run: () => void) => { cues.push({ at: clock + seconds, run }); wake(); };

  // Where the logo stands, to the fraction of a pixel. Read from its styles, as Contact scales it on screen
  const measure = () => {
    const s = getComputedStyle(mark), w = parseFloat(s.width), h = parseFloat(s.height);
    left = parseFloat(s.left); top = root.getBoundingClientRect().height - parseFloat(s.bottom) - h;
    unit = w / MARK.width;
    lines = h > w * 0.3 ? 2 : 1;
    guides.style.setProperty("--pen", String(2 / unit)); // two pixels, in the artwork's units
    world.fit(left, top, unit, lines, root.clientWidth, root.clientHeight);
  };

  const draw = (k: number, dt: number) => {
    let far = 0;
    bodies.forEach((b, i) => {
      if (!b.on) return;
      const { x, y, a } = world.pose(i, k), d = Math.hypot(x, y) + Math.abs(a) * 40;
      far = Math.max(far, d);
      const t = d ? `translate3d(${x.toFixed(3)}px,${y.toFixed(3)}px,0) rotate(${a.toFixed(5)}rad)` : "";
      for (const el of els[i]) el.style.transform = t;
      const want = clamp((d - 5) / 60, 0, 1);
      ghost[i] += (want - ghost[i]) * (1 - Math.exp(-dt / (want > ghost[i] ? 0.05 : 0.16)));
      ghosts[i].style.opacity = ghost[i].toFixed(3);
      if (i !== world.held) return;
      const l = LETTERS[i], mx = left + (l.x + l.w / 2) * unit + x, my = top + (l.y + l.h / 2) * unit + y;
      tag.style.transform = `translate3d(${clamp(mx + (l.w / 2) * unit + 8, 8, root.clientWidth - 112).toFixed(1)}px,${clamp(my - (l.h / 2) * unit - 12, 8, root.clientHeight - 30).toFixed(1)}px,0)`;
      tagX.textContent = `x ${figure(l.x + x / unit)}`; tagY.textContent = `y ${figure(-y / unit)}`;
    });
    // Quick to appear, slow to leave, so the lines never flicker as a letter settles
    const want = clamp((far - 6) / 90, 0, 1);
    glow += (want - glow) * (1 - Math.exp(-dt / (want > glow ? 0.07 : 0.34)));
    guides.style.opacity = glow.toFixed(3);
  };

  const frame = (t: number) => {
    // The first frames after loading are the slowest: hold the clock until they are through. After that it keeps real time, whatever the frame rate
    const dt = frames++ < 2 ? 0 : clamp((t - last) / 1000, 0, 0.1);
    last = t;
    clock += dt;
    const k = world.run(dt, !arriving);
    cues = cues.filter((c) => (c.at <= clock ? (c.run(), false) : true));
    draw(k, dt);
    if (world.still() && !cues.length && glow < 0.004) {
      world.settle();
      glow = 0; ghost.fill(0);
      draw(1, 1);
      raf = 0;
      delete root.dataset.moving;
    } else raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (raf) return;
    root.dataset.moving = "";
    last = performance.now(); frames = 2;
    raf = requestAnimationFrame(frame);
  };

  const letterAt = (e: PointerEvent) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>(".letter");
    return el && mark.contains(el) ? Number(el.dataset.letter) : -1;
  };
  const down = (e: PointerEvent) => {
    if (!active || arriving || world.held >= 0 || e.button !== 0) return;
    const i = letterAt(e);
    if (i < 0) return;
    e.preventDefault();
    pointer = e.pointerId; // only this finger moves it
    world.grab(i, e.clientX, e.clientY);
    els[i].forEach((el) => el.classList.add("is-held"));
    guides.dataset.line = String(LETTERS[i].line);
    root.dataset.holding = "";
    wake();
  };
  const hold = (e: PointerEvent) => { world.target = { x: clamp(e.clientX, 0, root.clientWidth), y: clamp(e.clientY, 0, root.clientHeight) }; };
  const move = (e: PointerEvent) => {
    if (world.held >= 0) { if (e.pointerId === pointer) hold(e); return; }
    if (calm || !active || arriving || e.pointerType !== "mouse") return;
    const gap = e.timeStamp - ptr.t, dt = Math.max(gap, 4) / 1000, vx = (e.clientX - ptr.x) / dt, vy = (e.clientY - ptr.y) / dt;
    ptr = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (gap > 80) return;
    const i = letterAt(e);
    if (i < 0 || !world.touches(i, e.clientX, e.clientY)) return;
    // The letter takes on a little of the pointer's speed, never more
    const b = bodies[i], v = Math.hypot(vx, vy) || 1, cap = Math.min(v * 0.12, 200) / v, share = 1 - Math.exp(-dt / 0.03);
    world.nudge(i, e.clientX, e.clientY, (vx * cap - b.vx) * share, (vy * cap - b.vy) * share);
    guides.dataset.line = String(LETTERS[i].line);
    wake();
  };
  const up = (e?: Event) => {
    if (world.held < 0 || (e instanceof PointerEvent && e.pointerId !== pointer)) return;
    if (e?.type === "pointerup") hold(e as PointerEvent);
    els[world.held].forEach((el) => el.classList.remove("is-held"));
    world.drop(calm);
    delete root.dataset.holding;
  };

  const ro = new ResizeObserver(measure);
  ro.observe(root);
  measure();
  root.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  window.addEventListener("blur", up);

  // The arrival. On a slow connection the page has already shown itself by now (land-safety in the styles): then it stays as it is
  const late = "late" in root.dataset || Number(getComputedStyle(els[0][0]).opacity) > 0;
  if (late) root.dataset.late = ""; // remembered, as React starts this twice in development
  if (calm || late) onReady();
  else {
    arriving = true;
    root.dataset.arriving = "";
    const W = root.clientWidth, H = root.clientHeight, spots = lines === 2 ? TALL : WIDE, lean = lines === 2 ? 1 : Math.min(1, (1.9 * H) / W); // on a shallow page they tilt less, for want of height
    let end = 0;
    bodies.forEach((b, i) => {
      if (!b.on) return;
      const [sx, sy, turn] = spots[i], half = (LETTERS[i].w * unit) / 2 + 8;
      // Hanging, not frozen: a slow drift, each its own way, which also bends the path home
      Object.assign(b, { x: clamp(sx * W, half, W - half) - b.hx, y: sy * H - b.hy, a: (turn * lean * Math.PI) / 180, vx: ((i % 3) - 1) * 26, vy: i % 2 ? 20 : -18, va: turn > 0 ? 0.1 : -0.1 });
      Object.assign(b, { px: b.x, py: b.y, pa: b.a });
      const hang = HANG + (lines === 1 ? i * GAP : i > 6 ? (i - 7) * GAP * 0.8 : LEAD + i * GAP * 0.8);
      world.release(b, hang, PACE);
      end = Math.max(end, hang + 1.1);
      els[i].forEach((el) => el.firstElementChild?.animate([{ opacity: 0, scale: 0.84 }, { opacity: 1, scale: 1 }], { duration: 620, delay: ((i * 5) % 7) * 34, easing: "cubic-bezier(.2,.7,.1,1)", fill: "backwards" }));
    });
    draw(1, 0);
    raf = requestAnimationFrame(frame);
    root.dataset.moving = "";
    cue(WORDS[lines - 1], onReady);
    cue(end, () => { arriving = false; delete root.dataset.arriving; });
  }
  root.dataset.lettered = ""; // data attributes, not classes: React owns the class name

  return {
    setActive: (on) => { active = on; if (!on) up(); },
    // A small wave through the word, once an enquiry is sent
    ripple: () => {
      if (calm) return;
      bodies.forEach((b, i) => { if (b.on) cue(0.25 + i * 0.05, () => { b.vy -= Math.max(1300 * unit, 420); }); });
    },
    destroy: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      root.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", up);
      els.flat().forEach((el) => { el.style.transform = ""; });
      for (const k of ["moving", "holding", "arriving", "lettered"]) delete root.dataset[k];
    },
  };
}
