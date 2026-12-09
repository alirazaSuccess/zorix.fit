import type { Metadata } from "next";
import { AfterLaunchHomePage } from "@/components/home/after-launch-home-page";
import { ComingSoonPage } from "@/components/home/coming-soon-page";

// Set STORE_LAUNCHED=true in Vercel when the store is ready to go live.
// Keep it false (or unset) before launch to show the Coming Soon experience.
const isStoreLaunched = process.env.STORE_LAUNCHED === "true";

export const metadata: Metadata = isStoreLaunched
  ? {
      title: "ZORIX — Comfort, Confidence & Everyday Essentials",
      description: "Discover thoughtfully designed lingerie, sleepwear and everyday essentials by ZORIX.",
      alternates: { canonical: "https://zorix.fit" },
      openGraph: {
        title: "ZORIX — Comfort, Confidence & Everyday Essentials",
        description: "Discover thoughtfully designed lingerie, sleepwear and everyday essentials by ZORIX.",
        url: "https://zorix.fit",
        siteName: "ZORIX",
        images: ["/assets/home-page-banner.jpg"],
        type: "website"
      }
    }
  : {
      title: "ZORIX — Something Beautiful Is Coming",
      description: "A new expression of comfort, confidence and everyday elegance. ZORIX is coming soon.",
      alternates: { canonical: "https://zorix.fit" },
      openGraph: {
        title: "ZORIX — Something Beautiful Is Coming",
        description: "A new expression of comfort, confidence and everyday elegance. Coming soon.",
        url: "https://zorix.fit",
        siteName: "ZORIX",
        images: ["/assets/home-page-banner.jpg"],
        type: "website"
      }
    };

export default function HomePage() {
  return isStoreLaunched ? <AfterLaunchHomePage /> : <ComingSoonPage />;
}
