import type { Metadata, Viewport } from "next";
import { Poppins, Noto_Sans_Telugu, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-poppins",
});

// Telugu/Hindi fonts are only for the printed stand's local-language line. Not preloaded:
// browsers download them only when such text is actually on screen (unicode-range),
// so the English review page never pays for them.
const telugu = Noto_Sans_Telugu({
  subsets: ["telugu"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
  variable: "--font-telugu",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
  variable: "--font-deva",
});

export const metadata: Metadata = {
  title: { default: process.env.MY_BRAND_NAME || "Review Assistant", template: "%s" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${telugu.variable} ${devanagari.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
