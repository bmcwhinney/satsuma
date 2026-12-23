import { LETTERS, MARK } from "@/lib/letters";

const pc = (n: number, of: number) => `${(n / of) * 100}%`;
// The construction, from the master: cap height, x-height and baseline, in the artwork's units
const LINES = [
  { y: 16, name: "Cap height" },
  { y: 196, name: "x-height" },
  { y: 726, name: "Baseline" },
];
const X = (n: number) => `calc(var(--w) * ${n / MARK.width})`;

/* The logo, one element per letter, so each can move on its own (lib/loose-letters.ts moves them).
   Drawn twice on the page: orange on Pith, and white on the Ultramarine sheet that slides over it. */
export default function Mark({ guides = false }: { guides?: boolean }) {
  return (
    <div className="mark" aria-hidden="true">
      {guides && (
        <div className="guides" data-line="1">
          {([1, 2] as const).map((line) => (
            <div key={line} className={`guides-${line}`}>
              {LINES.map((l, n) => (
                <i key={l.name} className="guide-h" style={{ top: X(l.y + (line - 1) * 950), "--d": `${n * 0.07}s` }}><span>{l.name}</span></i>
              ))}
              {LETTERS.filter((l) => l.line === line).map((l, n) => (
                <i key={l.x} className="guide-v" style={{ left: X(l.x), "--d": `${0.08 + n * 0.045}s` }}><span style={{ top: `calc(100% - var(--foot) - var(--lm) - var(--h) + ${X((line - 1) * 950)})` }}>{l.x}</span></i>
              ))}
            </div>
          ))}
          {LETTERS.map((l, i) => (
            <svg key={i} data-ghost={i} data-line={l.line} viewBox={`${l.x} ${l.y} ${l.w} ${l.h}`} style={{ "--d": `${0.1 + (i % 7) * 0.05}s`, left: X(l.x), top: X(l.y), width: X(l.w), height: X(l.h) }}><path d={l.d} pathLength={1} /></svg>
          ))}
        </div>
      )}
      {LETTERS.map((l, i) => (
        <span key={i} className="letter" data-letter={i} data-line={l.line} style={{ left: pc(l.x, MARK.width), top: X(l.y), width: pc(l.w, MARK.width), height: X(l.h) }}>
          <svg viewBox={`${l.x} ${l.y} ${l.w} ${l.h}`} focusable="false"><path d={l.d} /></svg>
        </span>
      ))}
    </div>
  );
}
