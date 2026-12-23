import type { Metadata } from "next";
import Link from "next/link";
import "@/styles/plain.css";

export const metadata: Metadata = {
  title: { absolute: "Privacy — Satsuma Studio" },
  description: "How Satsuma Studio collects, uses and protects personal information.",
  alternates: { canonical: "/privacy" },
};

/* What this page says must stay true of the site. When the bot check is switched on (lib/turnstile.ts), add Cloudflare to
   "Who we share it with" and to "Cookies", and change the date. */
export default function Privacy() {
  return (
    <div className="plain">
      <header><Link href="/" aria-label="Satsuma Studio home"><img src="/assets/logo/satsuma-logo.svg" alt="Satsuma" width={3882} height={742} /></Link></header>
      <main id="main">
        <h1 className="display">Privacy</h1>
        <p className="date">Last updated 23 December 2026</p>

        <p>This page explains what personal information Satsuma Studio collects, why we use it and the choices you have. It covers this website, enquiries, our work with clients, and the pages where clients view proposals and pay invoices.</p>
        <p>Satsuma Studio is a trading name of Standard Practice Group Ltd, which is responsible for your information. Email us about any of this at <a href="mailto:hello@satsuma.studio">hello@satsuma.studio</a>.</p>

        <h2>What we collect</h2>
        <ul>
            <li><strong>Enquiries:</strong> your name, email address, company and message. If you use our enquiry form, a coded version of your internet address is also held for a short time to limit spam.</li>
            <li><strong>Clients:</strong> business contact details, your address if you give us one, project records, and our emails and meetings with you.</li>
            <li><strong>Proposals:</strong> when a proposal is first opened and, if you accept it, your name, email address and the time.</li>
            <li><strong>Invoices and payments:</strong> what was billed, and the amount, date and reference of each payment.</li>
            <li><strong>Visiting this website:</strong> technical details your browser sends, such as your internet address, which our hosting company uses to deliver the site and keep it secure.</li>
        </ul>
        <p>Most of this comes from you. Sometimes a colleague, or someone who recommends us, gives us your business contact details.</p>

        <h2>Paying by card</h2>
        <p>Online payments are handled by Stripe on its own secure page. You give your payment details to Stripe, not to us, and we never see your full card number. Stripe shares details of the payment with us, such as your name, email address, billing postcode and the last four digits of the card, and may email you a receipt.</p>
        <p>Stripe also uses payment information for its own purposes, such as preventing fraud. Its <a href="https://stripe.com/gb/privacy" target="_blank" rel="noopener noreferrer">privacy policy</a> explains how. If you choose another payment company at checkout, its own policy applies too.</p>

        <h2>Why we use it</h2>
        <ul>
            <li><strong>To carry out our contract with you,</strong> or prepare one: quoting, delivering the work, invoicing and taking payment.</li>
            <li><strong>To meet our legal obligations:</strong> keeping company, accounting and tax records.</li>
            <li><strong>For our legitimate interests</strong> in running the studio: replying to enquiries, managing client relationships, and keeping our website and systems secure.</li>
        </ul>
        <p>We don’t sell your information, use it for advertising, or make automated decisions about you.</p>

        <h2>Who we share it with</h2>
        <p>We use these companies to run the studio:</p>
        <ul>
            <li><strong>Netlify</strong> hosts this website.</li>
            <li><strong>Vercel</strong> hosts our client pages and studio system.</li>
            <li><strong>Supabase</strong> stores our studio records, in London.</li>
            <li><strong>Stripe</strong> takes online payments.</li>
            <li><strong>Namecheap</strong> provides our email.</li>
            <li><strong>Google</strong> provides our calendar and video meetings.</li>
        </ul>
        <p>We may also share information with professional advisers such as accountants, or where the law requires it.</p>
        <p>Some of these companies may handle information outside the UK. Where they do, we rely on the safeguards UK data protection law allows, such as approved contract terms.</p>

        <h2>How we protect it</h2>
        <p>Only people in our studio who need your information can sign in to our systems. Information is encrypted when it’s sent to and from our website and client pages. Proposals, invoices and client portals open only through private links.</p>

        <h2>How long we keep it</h2>
        <p>We keep invoices and accounting records for six years after the end of the financial year they relate to. We keep other client records while we work together and for as long as we may need them afterwards, for example to answer questions about the work. We delete enquiries that don’t lead to work once we no longer need them.</p>

        <h2>Cookies</h2>
        <p>This website sets no cookies of its own and has no advertising or visitor tracking. Its fonts and styling come from this website, not from other companies. Stripe uses cookies on its payment page, as its policy explains.</p>

        <h2>Your rights</h2>
        <p>You can ask us for a copy of your information, or ask us to correct it, delete it, move it or limit how we use it. You can also object to how we use it. Email <a href="mailto:hello@satsuma.studio">hello@satsuma.studio</a> and we’ll reply within one month.</p>
        <p>If you’re unhappy with our reply, you can complain to the <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noopener noreferrer">Information Commissioner’s Office</a>.</p>

        <h2>Changes</h2>
        <p>If we change how we use personal information, we’ll update this page and the date at the top.</p>
      </main>
      <footer><p>Satsuma Studio is a trading name of Standard Practice Group Ltd. Registered in England and Wales, company number 16966544. Registered office: 86–90 Paul Street, London EC2A 4NE.</p></footer>
    </div>
  );
}
