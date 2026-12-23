"use client";
import { Fragment, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { edgeMap } from "@/components/glass";

/* A button of clear glass, the material of the site's header bar and of Satsuma Software. What passes behind it bends
   at the rim (Chromium; elsewhere it is the same glass without the bend). It leans towards the pointer, the light on it
   follows, and it gives when pressed. */
const ID = "glass-contact";
const LENS = [
  { c: "r", k: 1.14, m: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { c: "g", k: 1, m: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { c: "b", k: 0.86, m: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" },
];

export default function GlassButton({ open, controls, onClick, buttonRef, children }: { open: boolean; controls: string; onClick: () => void; buttonRef: React.RefObject<HTMLButtonElement | null>; children: ReactNode }) {
  const filter = useRef<SVGFilterElement>(null);
  const [lens, setLens] = useState(false);

  useEffect(() => {
    const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands ?? [];
    if (!brands.some((b) => /Chromium/.test(b.brand))) return;
    const el = buttonRef.current, f = filter.current;
    if (!el || !f) return;
    const w = el.offsetWidth, h = el.offsetHeight, img = f.querySelector("feImage")!;
    img.setAttribute("href", edgeMap(w, h, h / 2, h * 0.3));
    for (const n of [f, img]) { n.setAttribute("width", String(w)); n.setAttribute("height", String(h)); }
    setLens(true);
  }, [buttonRef]);

  // Where the pointer is, from -1 to 1 across the glass
  const lean = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    el.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  };
  const rest = (e: PointerEvent<HTMLButtonElement>) => { e.currentTarget.style.setProperty("--px", "0"); e.currentTarget.style.setProperty("--py", "0"); };

  return (
    <>
      <svg className="glass-defs" aria-hidden="true" focusable="false">
        <filter ref={filter} id={ID} x="0" y="0" width="1" height="1" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
          {LENS.map(({ c, k, m }) => (
            <Fragment key={c}>
              <feDisplacementMap in="SourceGraphic" in2="map" scale={44 * k} xChannelSelector="R" yChannelSelector="G" />
              <feColorMatrix values={m} result={c} />
            </Fragment>
          ))}
          <feBlend in="r" in2="g" mode="screen" result="rg" />
          <feBlend in="rg" in2="b" mode="screen" />
        </filter>
      </svg>
      <button ref={buttonRef} type="button" className={`glass land-contact${lens ? " has-lens" : ""}`} aria-expanded={open} aria-controls={controls} onClick={onClick} onPointerMove={lean} onPointerLeave={rest}>
        <span className="glass-light" aria-hidden="true"><i /></span>
        {children}
      </button>
    </>
  );
}
