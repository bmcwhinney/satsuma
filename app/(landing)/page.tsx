import type { Metadata } from "next";
import Landing from "@/components/landing/Landing";
import "@/styles/landing.css";

export const metadata: Metadata = {
  title: { absolute: "Satsuma Studio — Independent digital studio" },
  description: "Satsuma designs and builds websites, e-commerce and brand identities for independent businesses.",
  alternates: { canonical: "/" },
  openGraph: { url: "/", siteName: "Satsuma Studio", type: "website", locale: "en_GB", images: [{ url: "/assets/satsuma-share.png", width: 1200, height: 630, alt: "The Satsuma S, white on orange" }], title: "Satsuma Studio — An independent digital studio", description: "Websites, e-commerce and brand identities for independent businesses." },
};

export default function Page() {
  return <Landing />;
}
