/* What an enquiry is, and how it is sent. Shared by the full form (components/EnquiryForm) and the landing page's
   short one (components/landing/ContactForm). It posts to /api/enquiry, which passes it to the Satsuma Studio Hub.
   Until the Hub is connected (503) it opens a prepared email to the studio instead. */
import type { BotCheck } from "@/lib/turnstile";

export const EMAIL = "hello@satsuma.studio";
export const SERVICES = [
  { value: "Digital", label: "Website or e‑commerce", note: "Designed and built in-house" },
  { value: "Launch", label: "Website and identity", note: "Developed together, as one" },
  { value: "Brand", label: "Brand", note: "Strategy, naming and identity" },
  { value: "Not sure", label: "Not yet defined", note: "We can help shape the brief" },
];
export const BUDGETS = ["Under £5k", "£5–10k", "£10–25k", "£25k+", "To be discussed"];

export type Required = "name" | "email" | "message";
export const REQUIRED: Required[] = ["name", "email", "message"];
export const valid: Record<Required, (v: string) => boolean> = {
  name: (v) => v.length > 0,
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  message: (v) => v.length >= 10,
};
export const ERRORS: Record<Required, string> = {
  name: "Please add your name.",
  email: "Please add a valid email address.",
  message: "Please add a few words about the project.",
};

export type Brief = { services: string[]; budget: string; timeline: string; name: string; email: string; company: string; message: string };
export const EMPTY: Brief = { services: [], budget: "", timeline: "", name: "", email: "", company: "", message: "" };
export const readBrief = (el: HTMLFormElement): Brief => {
  const d = new FormData(el);
  const s = (k: string) => String(d.get(k) ?? "").trim();
  return { services: d.getAll("services").map(String), budget: s("budget"), timeline: s("timeline"), name: s("name"), email: s("email"), company: s("company"), message: s("message") };
};
export const labelOf = (v: string) => SERVICES.find((o) => o.value === v)?.label ?? v;

export const BOOKING = "https://hub.satsuma.studio/book/start"; // where a new enquirer can choose a time to talk. Takes what they have just told us, so they don't type it twice
export type Sent = { sent: string; call?: boolean } | { error: string }; // call: the enquiry is safely in, so a call can be offered

export async function sendEnquiry(b: Brief, o: { requestId: string; website: string; elapsed: number; bot: BotCheck | null }): Promise<Sent> {
  const message = [
    b.services.length ? `Interested in: ${b.services.map(labelOf).join(", ")}` : "",
    b.budget ? `Budget: ${b.budget}` : "",
    b.timeline ? `Timeline: ${b.timeline}` : "",
    "",
    b.message,
  ].filter((l, i, a) => l || (i > 0 && a[i - 1])).join("\n").trim();
  try {
    const token = (await o.bot?.token()) ?? "";
    if (!token && o.bot?.asking()) return { error: "Please tick the box, then send again." };
    const res = await fetch("/api/enquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request_id: o.requestId, name: b.name, email: b.email, company: b.company, message, website: o.website, elapsed: Math.round(o.elapsed), token }),
    });
    if (res.ok) return { sent: "Your enquiry has been received.\nWe will reply by email, or you can choose a time to talk.", call: true };
    if (res.status === 503) {
      const subject = `New enquiry${b.services.length ? ` — ${b.services.map(labelOf).join(", ")}` : ""}${b.company ? ` — ${b.company}` : ""}`;
      const body = `${message}\n\n${b.name}${b.company ? `, ${b.company}` : ""}\n${b.email}`;
      window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return { sent: "Your email application should now be open with the enquiry prepared. Send it from there and we will reply shortly." };
    }
    const data = await res.json().catch(() => ({}));
    o.bot?.reset();
    return { error: data.retry ? data.error : `${data.error || "We could not send your enquiry."} Please email ${EMAIL}.` };
  } catch {
    o.bot?.reset();
    return { error: `We could not send your enquiry. Please try again, or email ${EMAIL}.` };
  }
}
