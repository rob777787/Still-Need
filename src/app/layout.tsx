import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Public Sans (SIL Open Font License), self-hosted so builds and pages never call Google.
const sans = localFont({ src: "./fonts/PublicSans-Variable.woff2", weight: "100 900", variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Still Need: collect the tax documents your clients still owe", template: "%s · Still Need" },
  description: "Collect the tax documents your clients still owe you.",
  
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f3f5f8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
