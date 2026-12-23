import Link from "next/link";
import "@/styles/plain.css";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="plain plain--short">
      <header><Link href="/" aria-label="Satsuma Studio home"><img src="/assets/logo/satsuma-logo.svg" alt="Satsuma" width={3882} height={742} /></Link></header>
      <main id="main">
        <h1 className="display">Page not found</h1>
        <p>This page has moved or no longer exists. <Link href="/">Go to the homepage</Link></p>
      </main>
    </div>
  );
}
