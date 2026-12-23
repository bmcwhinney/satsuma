"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Mark from "@/components/landing/Mark";
import ContactForm from "@/components/landing/ContactForm";
import GlassButton from "@/components/landing/GlassButton";
import { looseLetters, type LooseLetters } from "@/lib/loose-letters";
import { EMAIL } from "@/lib/enquiry";

/* The landing page: one screen, no scrolling. The wordmark fills the width and its letters are loose (lib/loose-letters.ts).
   Contact, a glass button, fills with Ultramarine, which grows into a sheet over the page; the logo turns white exactly where the sheet passes over it,
   because the sheet carries its own white copy in the same place. */
const HASH = "#contact";

export default function Landing() {
  const root = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const letters = useRef<LooseLetters | null>(null);
  const pushed = useRef(false); // we added the #contact history entry, so closing goes back over it
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [from, setFrom] = useState<CSSProperties>({});

  useEffect(() => {
    if (!root.current) return;
    const l = looseLetters(root.current, () => setReady(true));
    letters.current = l;
    return () => { l.destroy(); letters.current = null; };
  }, []);

  // The sheet starts as the blue that fills the glass, just inside its rim, and drains back into it
  const place = useCallback(() => {
    const b = button.current;
    if (!b) return;
    const l = b.offsetLeft + 1, t = b.offsetTop + 1, r = l + b.offsetWidth - 2, u = t + b.offsetHeight - 2;
    setFrom({ "--st": `${t}px`, "--sr": `${window.innerWidth - r}px`, "--sb": `${window.innerHeight - u}px`, "--sl": `${l}px` });
  }, []);
  useEffect(() => {
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [place]);

  // The address follows the sheet, so Back closes it and satsuma.studio/#contact opens it
  useEffect(() => {
    const sync = () => { const on = window.location.hash === HASH; if (!on) pushed.current = false; setOpen(on); };
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => { window.removeEventListener("popstate", sync); window.removeEventListener("hashchange", sync); };
  }, []);
  const show = () => { place(); window.history.pushState(null, "", HASH); pushed.current = true; setOpen(true); };
  const hide = useCallback(() => {
    setOpen(false);
    if (pushed.current) window.history.back();
    else window.history.replaceState(null, "", window.location.pathname);
    pushed.current = false;
  }, []);

  const was = useRef(false);
  useEffect(() => {
    letters.current?.setActive(!open);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", open ? "#1C1F66" : "#FAF1EA");
    if (!open) { if (was.current) button.current?.focus({ preventScroll: true }); was.current = false; return; }
    was.current = true;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, hide]);

  return (
    <main id="main" ref={root} className={`land${open ? " is-open" : ""}${ready ? " is-ready" : ""}`} style={from}>
      <div className="land-page" inert={open}>
        <h1 className="land-line">Satsuma designs and builds websites, e&#8209;commerce and brand identities for independent businesses with a distinct point of view.</h1>
        <Mark guides />
        <footer className="land-foot">
          <p>Satsuma Studio is a trading name of Standard Practice Group Ltd, registered in England and Wales, no.&nbsp;16966544. <Link href="/privacy">Privacy</Link></p>
          <ul>
            <li><a href="https://www.instagram.com/wearesatsumastudio" rel="noopener">Instagram</a></li>
            <li><a href="https://www.linkedin.com/company/studiosatsuma" rel="noopener">LinkedIn</a></li>
            <li><a href={`mailto:${EMAIL}`}>{EMAIL}</a></li>
          </ul>
        </footer>
      </div>
      <section id="contact" className="sheet" aria-label="Contact" inert={!open}>
        <div className="sheet-in">
          <div className="sheet-head">
            <h2 className="display">Start a project</h2>
            <p className="lg">A personal reply by email, usually with a few questions about the project.</p>
            <a className="sheet-mail" href={`mailto:${EMAIL}`}>{EMAIL}</a>
          </div>
          <ContactForm open={open} onSent={() => letters.current?.ripple()} />
        </div>
        <Mark />
      </section>
      <GlassButton buttonRef={button} open={open} controls="contact" onClick={open ? hide : show}>
        <span className="glass-label glass-label--go" aria-hidden={open}>Contact</span><span className="glass-label glass-label--back" aria-hidden={!open}>Close</span>
      </GlassButton>
      <span className="readout" aria-hidden="true" />
    </main>
  );
}
