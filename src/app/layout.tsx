import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Still Need: one-page proposals for contractors", template: "%s | Still Need" },
  description: "Send us the job and your prices. We send back a clean one-page proposal you can forward to your customer.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1b62a8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
