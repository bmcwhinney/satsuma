/* Clear glass for the header bar and menu, the material Satsuma shares with Satsuma Software.
   - edgeMap: a displacement map that bends the page at the glass's rounded edge, like a lens. Chromium applies it
     through an SVG backdrop filter; other browsers show the same clear glass without the bending.
   - toneBehind: whether the page under a point is light or dark, so the glass can tint itself to keep its text legible. */

// Signed distance from a point to the edge of a rounded rectangle (negative inside)
function sdf(x: number, y: number, w: number, h: number, r: number) {
  const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// Red and green carry the x and y push (128 = none). Strongest at the rim, fading to nothing a band's width in.
export function edgeMap(w: number, h: number, r: number, band: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5, py = y + 0.5, d = -sdf(px, py, w, h, r);
    const i = (y * w + x) * 4;
    let vx = 0, vy = 0;
    if (d > 0 && d < band) {
      const nx = sdf(px + 1, py, w, h, r) - sdf(px - 1, py, w, h, r), ny = sdf(px, py + 1, w, h, r) - sdf(px, py - 1, w, h, r);
      const n = Math.hypot(nx, ny) || 1, m = (1 - d / band) ** 2;
      vx = (-nx / n) * m; vy = (-ny / n) * m; // towards the middle: the rim gathers the page in, as a lens does
    }
    img.data[i] = 128 + vx * 127; img.data[i + 1] = 128 + vy * 127; img.data[i + 2] = 128; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

const lum = (r: number, g: number, b: number) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

// The first solid background beneath the point, outside the glass itself
export function toneBehind(x: number, y: number, skip: Element): "light" | "dark" {
  for (const top of document.elementsFromPoint(x, y)) {
    if (skip.contains(top)) continue;
    for (let n: Element | null = top; n && n !== document.documentElement; n = n.parentElement) {
      const m = getComputedStyle(n).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if (m && (m[3] ?? 1) > 0.5) return lum(m[0], m[1], m[2]) < 0.3 ? "dark" : "light";
    }
    return "light";
  }
  return "light";
}
