import type { Metadata } from "next";
import { AfterLaunchHomePage } from "@/components/home/after-launch-home-page";
import { ComingSoonPage } from "@/components/home/coming-soon-page";

export const dynamic = "force-dynamic";

async function getLaunchStatus() {
  const base = process.env.COMMERCE_API_URL?.replace(/\/$/, "");
  if (!base) return false;
  try {
    const response = await fetch(base + "/v1/storefront/launch-status", { cache: "no-store" });
    if (!response.ok) return false;
    const result = await response.json();
    return result.launched === true;
  } catch {
    return false;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const launched = await getLaunchStatus();
  return launched
    ? {
        title: "ZORIX — Comfort, Confidence & Everyday Essentials",
        description: "Discover thoughtfully designed lingerie, sleepwear and everyday essentials by ZORIX.",
        alternates: { canonical: "https://zorix.fit" },
        openGraph: {
          title: "ZORIX — Comfort, Confidence & Everyday Essentials",
          description: "Discover thoughtfully designed lingerie, sleepwear and everyday essentials by ZORIX.",
          url: "https://zorix.fit",
          siteName: "ZORIX",
          images: ["https://res.cloudinary.com/uveuhfoo/image/upload/v1796846005/zorix/site/banners/home-page-banner-4a66a312.webp"],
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
          images: ["https://res.cloudinary.com/uveuhfoo/image/upload/v1796846005/zorix/site/banners/home-page-banner-4a66a312.webp"],
          type: "website"
        }
      };
}

export default async function HomePage() {
  const launched = await getLaunchStatus();
  return launched ? <AfterLaunchHomePage /> : <ComingSoonPage />;
}
