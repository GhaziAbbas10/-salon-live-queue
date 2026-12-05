import type { Metadata, Viewport } from "next";
import { Inter, Noto_Nastaliq_Urdu, Poppins } from "next/font/google";
import { PRESETS } from "@/lib/theme/presets";
import { themeToCssVars } from "@/lib/theme/resolve";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

// Latin letters/digits on Urdu pages (tokens, numbers, names). No fallback
// face, so Urdu letters skip it and fall through to Nastaliq.
const latinInUrdu = Poppins({
  variable: "--font-latin-in-urdu",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

const nastaliq = Noto_Nastaliq_Urdu({
  variable: "--font-nastaliq",
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Live Queue for Salons",
  description: "Skip the wait: join the salon queue from your phone and get called when it's your turn.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Pages outside a salon (landing, owner console) use the default Neon Night
  // tokens; salon pages override them in app/s/[slug]/layout.tsx.
  return (
    <html
      lang="en"
      className={`${inter.variable} ${poppins.variable} ${latinInUrdu.variable} ${nastaliq.variable} h-full antialiased`}
      style={themeToCssVars(PRESETS["neon-night"])}
    >
      <body className="app-bg min-h-full">{children}</body>
    </html>
  );
}
