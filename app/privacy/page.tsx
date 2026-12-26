import type { Metadata } from "next";
import Link from "next/link";
import { EMAIL } from "@/lib/enquiry";
import "@/styles/plain.css";

export const metadata: Metadata = {
  title: { absolute: "Privacy — Satsuma Studio" },
  description: "How Satsuma Studio collects, uses and protects personal information.",
  alternates: { canonical: "/privacy" },
};

/* What this page says must stay true of the site. When the bot check is switched on (lib/turnstile.ts), add Cloudflare to
   "Who we share it with" and to "Cookies", and change the date. The registered office has to appear somewhere on the site,
   and this is the only place it does. */
export default function Privacy() {
  return (
    <div className="plain plain--fine">
      <header><Link href="/" aria-label="Satsuma Studio home"><img src="/assets/logo/satsuma-logo.svg" alt="Satsuma" width={3882} height={742} /></Link></header>
      <main id="main">
        <section>
          <h1>Privacy</h1>
          <p>Standard Practice Group Ltd, trading as Satsuma Studio, is responsible for the personal information we collect on this website and in our work with clients.</p>
          <p>Last updated 26 December 2026</p>
        </section>
        <section>
          <h2>What we collect</h2>
          <ul>
            <li>Enquiries: your name, email address, company and message, and for a short time a coded version of your internet address, to limit spam.</li>
            <li>Calls: if you book one, your name, email address, the time, what you’re planning and, if we’re to ring you, your phone number.</li>
            <li>Clients: contact details, project records, emails and meetings.</li>
            <li>Proposals: when one is first opened and, if you accept it, your name, email address and the time.</li>
            <li>Payments: what was billed, and the amount, date and reference of each payment.</li>
            <li>Visits: technical details your browser sends, such as your internet address, which our hosting company uses to deliver the site and keep it secure.</li>
          </ul>
          <p>Most of it comes from you. Sometimes a colleague, or someone who recommends us, gives us your contact details.</p>
        </section>
        <section>
          <h2>Paying by card</h2>
          <p>Stripe takes payments on its own page, so we never see your full card number. It sends us details such as your name, email address, billing postcode and the card’s last four digits, and may email you a receipt. It also uses payment information for its own purposes, such as preventing fraud, under its <a href="https://stripe.com/gb/privacy" target="_blank" rel="noopener noreferrer">privacy policy</a>. Any other payment company you choose at checkout has its own.</p>
        </section>
        <section>
          <h2>Why we use it</h2>
          <ul>
            <li>Contract: to quote, deliver the work, invoice and take payment.</li>
            <li>Legal obligation: to keep company, accounting and tax records.</li>
            <li>Legitimate interests: to reply to enquiries, manage client relationships, and keep our website and systems secure.</li>
          </ul>
          <p>We don’t sell it, use it for advertising, or make automated decisions about you.</p>
        </section>
        <section>
          <h2>Who we share it with</h2>
          <p>Netlify (this website), Vercel (client pages and studio system), Supabase (studio records, in London), Stripe (payments), Namecheap and Resend (email) and Google (calendar and video meetings).</p>
          <p>Also professional advisers, such as accountants, and anyone the law requires. Some may handle it outside the UK, under safeguards UK law allows, such as approved contract terms.</p>
        </section>
        <section>
          <h2>How we protect it</h2>
          <p>Only people in our studio who need it can sign in to our systems. It is encrypted on its way to and from our website and client pages. Proposals, invoices and client portals open only through private links.</p>
        </section>
        <section>
          <h2>How long we keep it</h2>
          <p>Invoices and accounting records, for six years after the end of the financial year they relate to. Other client records, while we work together and for as long as we may need them afterwards. Enquiries that don’t lead to work, until we no longer need them.</p>
        </section>
        <section>
          <h2>Cookies</h2>
          <p>None of our own, and no advertising or visitor tracking. Stripe uses cookies on its payment page.</p>
        </section>
        <section>
          <h2>Your rights</h2>
          <p><a href={`mailto:${EMAIL}`}>Email us</a> for a copy of your information, to have it corrected, deleted or moved, or to limit or object to how we use it. We’ll reply within one month. If you’re unhappy with our reply, you can complain to the <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noopener noreferrer">Information Commissioner’s Office</a>.</p>
        </section>
      </main>
      <footer>
        <p>Satsuma Studio is a trading name of Standard Practice Group Ltd, registered in England and Wales, no.&nbsp;16966544. Registered office: 86–90 Paul Street, London EC2A&nbsp;4NE.</p>
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
      </footer>
    </div>
  );
}
