/* Cloudflare Turnstile: an invisible check that a visitor is a person. It shows itself only when Cloudflare is unsure.
   Off until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set (see .env.example). */
type Api = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string;
  getResponse: (id: string) => string | undefined;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: Api } }

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Api> | null = null;

const load = () =>
  (loading ??= new Promise<Api>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile missing")));
    s.onerror = () => { loading = null; s.remove(); reject(new Error("Turnstile blocked")); };
    document.head.appendChild(s);
  }));

export type BotCheck = { token: () => Promise<string>; asking: () => boolean; reset: () => void; remove: () => void };

export function startBotCheck(el: HTMLElement): BotCheck | null {
  if (!SITE_KEY) return null;
  let id: string | undefined, api: Api | undefined, gone = false, asking = false, failed = false;
  // While Cloudflare is showing its tick box
  const ask = (on: boolean) => { asking = on; el.classList.toggle("is-asking", on); };
  const ready = load().then((t) => {
    if (gone) return;
    api = t;
    id = t.render(el, { sitekey: SITE_KEY, action: "enquiry", appearance: "interaction-only", theme: "light", size: "flexible",
      "before-interactive-callback": () => ask(true), "after-interactive-callback": () => ask(false),
      callback: () => { failed = false; },
      // Cloudflare does not trust this browser. It retries by itself; until it passes, the form gives the email address
      "error-callback": () => { failed = true; asking = false; return true; } });
  }).catch(() => {});
  return {
    // Waits for the check to finish; empty if it was blocked or took too long, and the server then refuses
    token: async () => {
      await Promise.race([ready, new Promise((r) => setTimeout(r, 8000))]);
      for (let i = 0; i < 80 && api && id; i++) {
        const t = api.getResponse(id);
        if (t) return t;
        if (asking || failed) return ""; // it needs the visitor: no use waiting
        await new Promise((r) => setTimeout(r, 250));
      }
      return "";
    },
    asking: () => asking,
    reset: () => { failed = false; if (api && id) api.reset(id); }, // a token works once
    remove: () => { gone = true; if (api && id) api.remove(id); },
  };
}
