/* Runs in <head> before the page paints, so content never flashes before it fades in.
   It swaps no-js for js (the CSS hides [data-reveal] only under .js), then fades each [data-reveal]
   element up as it scrolls into view: .9s on the site's ease, after the element's own --d delay.

   The fade uses the Web Animations API, so nothing React rendered is touched while the page hydrates.
   Once a fade has finished and React has hydrated (SiteEffects calls __satsumaHydrated), the element
   gets data-revealed and the animation is dropped, leaving no lingering transform or stacking context.
   A MutationObserver picks up [data-reveal] elements added later, including after client-side navigation. */
export const revealScript = `(function () {
  var d = document.documentElement;
  d.classList.remove('no-js');
  d.classList.add('js');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    window.__satsumaHydrated = function () {};
    return;
  }
  var seen = new WeakSet(), hydrated = false, finished = [];
  var settle = function (el, a) { el.setAttribute('data-revealed', ''); a.cancel(); };
  var show = function (el) {
    var delay = parseFloat(getComputedStyle(el).getPropertyValue('--d')) || 0;
    var a = el.animate(
      [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
      { duration: 900, delay: delay * 1000, easing: 'cubic-bezier(.2,.7,.1,1)', fill: 'both' }
    );
    a.onfinish = function () { hydrated ? settle(el, a) : finished.push([el, a]); };
  };
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); show(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  var scan = function () {
    document.querySelectorAll('[data-reveal]:not([data-revealed])').forEach(function (el) {
      if (!seen.has(el)) { seen.add(el); io.observe(el); }
    });
  };
  new MutationObserver(scan).observe(d, { childList: true, subtree: true });
  window.__satsumaHydrated = function () {
    hydrated = true;
    finished.splice(0).forEach(function (p) { settle(p[0], p[1]); });
  };
})();`;
