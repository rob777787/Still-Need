import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Public Sans (SIL Open Font License), self-hosted so builds and pages never call Google.
const sans = localFont({ src: "./fonts/PublicSans-Variable.woff2", weight: "100 900", variable: "--font-sans", display: "swap" });
// Archivo (SIL Open Font License) for headings; its width axis gives the condensed, printed-form feel.
const display = localFont({
  src: [{ path: "./fonts/Archivo-Variable.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-display",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata: Metadata = {
  title: { default: "Still Need: stop chasing clients for website content", template: "%s | Still Need" },
  description: "For web designers. Send each client one link. They upload their logo and photos and type their About text, and Still Need reminds them until it's all in.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1d2b53" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
