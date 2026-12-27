"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Light, lean } from "@/components/landing/GlassButton";
import { startBotCheck, type BotCheck } from "@/lib/turnstile";
import { BOOKING, BUDGETS, ERRORS, REQUIRED, SERVICES, readBrief, sendEnquiry, valid, type Required } from "@/lib/enquiry";

/* The landing page's enquiry form: one view on a large screen, two short steps on a small one, so it never scrolls.
   Every control is a native input, styled. The options, checks and sending are shared with the full form (lib/enquiry.ts). */
function Field({ name, label, invalid, children }: { name: string; label: string; invalid?: boolean; children: ReactNode }) {
  return (
    <div className={`q-field q-field--${name}${invalid ? " is-invalid" : ""}`}>
      <label htmlFor={`c-${name}`}><span>{label}</span>{children}</label>
      {invalid && <p id={`c-${name}-err`}>{ERRORS[name as Required]}</p>}
    </div>
  );
}

export default function ContactForm({ open, onSent }: { open: boolean; onSent: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const second = useRef<HTMLDivElement>(null);
  const requestId = useRef(""); // the same enquiry keeps its id when sent again, so the Hub never records it twice
  const opened = useRef(0);
  const botBox = useRef<HTMLDivElement>(null);
  const bot = useRef<BotCheck | null>(null);
  const [step, setStep] = useState(1);
  const [invalid, setInvalid] = useState<Partial<Record<Required, boolean>>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");
  const [call, setCall] = useState<Record<string, string> | null>(null); // what the booking page is told

  useEffect(() => { if (open) opened.current ||= performance.now(); }, [open]);
  useEffect(() => () => { bot.current?.remove(); bot.current = null; }, []);
  const startCheck = () => { if (!bot.current && botBox.current) bot.current = startBotCheck(botBox.current); };

  // A corrected field clears its error as you type
  const onChange = () => {
    requestId.current = "";
    if (!form.current || !Object.values(invalid).some(Boolean)) return;
    const b = readBrief(form.current);
    const left = Object.fromEntries(REQUIRED.map((n) => [n, !!invalid[n] && !valid[n](b[n])]));
    setInvalid(left);
    if (!Object.values(left).some(Boolean)) setError("");
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const el = e.currentTarget, b = readBrief(el);
    setError("");
    setInvalid(Object.fromEntries(REQUIRED.map((n) => [n, !valid[n](b[n])])));
    const bad = REQUIRED.find((n) => !valid[n](b[n]));
    if (bad) { (el.elements.namedItem(bad) as HTMLElement | null)?.focus(); return; }
    setBusy(true);
    startCheck();
    requestId.current ||= crypto.randomUUID();
    const result = await sendEnquiry(b, {
      requestId: requestId.current,
      website: (el.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "",
      elapsed: performance.now() - opened.current,
      bot: bot.current,
    });
    setBusy(false);
    if ("sent" in result) { setCall(result.call ? { name: b.name, email: b.email, note: b.message } : null); setSent(result.sent); onSent(); }
    else setError(result.error);
  };

  const field = (n: Required) => ({ id: `c-${n}`, name: n, required: true, ...(invalid[n] ? { "aria-invalid": true as const, "aria-describedby": `c-${n}-err` } : {}) });

  if (sent) return (
    <div className="q-done">
      <div role="status">
        <p className="display">Thank you</p>
        <p className="lg">{sent}</p>
      </div>
      {/* A form, not a link: their details travel inside the request, never in an address */}
      {call && (
        <form method="post" action={BOOKING}>
          {Object.entries(call).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <button type="submit" className="pill pill--orange q-call" {...lean}><Light />Book a call</button>
        </form>
      )}
    </div>
  );

  return (
    <form ref={form} className="q" data-step={step} noValidate onFocus={startCheck} onSubmit={onSubmit} onChange={onChange}>
      <div className="q-step q-step--1">
        <fieldset>
          <legend>What do you need?</legend>
          <div className="q-pills">
            {SERVICES.map((o) => (
              <label key={o.value}><input type="checkbox" name="services" value={o.value} /><span>{o.label}</span></label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Budget</legend>
          <div className="q-pills">
            {BUDGETS.map((v) => (
              <label key={v}><input type="radio" name="budget" value={v} /><span>{v}</span></label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="q-step q-step--2" ref={second} tabIndex={-1} role="group" aria-label="Your details">
        <Field name="name" label="Name" invalid={invalid.name}><input {...field("name")} autoComplete="name" maxLength={160} /></Field>
        <Field name="email" label="Email" invalid={invalid.email}><input {...field("email")} type="email" autoComplete="email" maxLength={254} /></Field>
        <Field name="company" label="Company, optional"><input id="c-company" name="company" autoComplete="organization" maxLength={160} /></Field>
        <Field name="message" label="The project, in a few sentences" invalid={invalid.message}><textarea {...field("message")} rows={1} maxLength={4500} data-lenis-prevent /></Field>
      </div>
      <div className="hp" aria-hidden="true">
        <label htmlFor="c-website">Leave this empty</label>
        <input id="c-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="q-foot">
        <div className="q-note">
          <div ref={botBox} className="bot-check" />
          <p className="q-error" role="status" aria-live="polite">{error}</p>
          {!error && <p>Your details are used only to respond to your enquiry.</p>}
        </div>
        <button type="button" className="q-back" onClick={() => setStep(1)}>Back</button>
        <button type="button" className="pill pill--orange q-next" onClick={() => { setStep(2); second.current?.focus({ preventScroll: true }); }} {...lean}><Light />Next</button>
        <button type="submit" className="pill pill--orange q-send" disabled={busy} {...lean}><Light />{busy ? "Sending" : "Send enquiry"}</button>
      </div>
    </form>
  );
}
