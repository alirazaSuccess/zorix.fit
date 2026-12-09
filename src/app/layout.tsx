import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { AnalyticsTracker } from "@/components/analytics-tracker";

export const metadata: Metadata = {
  title: "ZORIX — Comfort. Confidence. Everyday.",
  description: "Discover everyday essentials and considered pieces at ZORIX.",
  metadataBase: new URL("https://zorix.fit")
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AnalyticsTracker />
        {children}
        <Script
          id="metricool-web-tracker"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              function loadMetricoolScript(callback) {
                var head = document.getElementsByTagName("head")[0];
                var script = document.createElement("script");
                script.type = "text/javascript";
                script.src = "https://tracker.metricool.com/resources/be.js";
                script.onload = callback;
                script.onreadystatechange = callback;
                head.appendChild(script);
              }

              loadMetricoolScript(function () {
                if (window.beTracker) {
                  window.beTracker.t({
                    hash: "1e49bc0af15a1775d8d1f2fd48523ccd"
                  });
                }
              });
            `
          }}
        />
      </body>
    </html>
  );
}