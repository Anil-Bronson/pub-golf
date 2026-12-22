import type { Metadata, Viewport } from "next";
import { Archivo, Young_Serif } from "next/font/google";
import "./globals.css";
import BottomNav from "@/components/BottomNav";
import Gate from "@/components/Gate";
import { GameProvider } from "@/components/useGame";
import Overlays from "@/components/Overlays";

const body = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-body", display: "swap" });
const display = Young_Serif({ subsets: ["latin"], weight: "400", variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: "Anil's Birthday Pub Golf",
  description: "Lower Lonsdale · Sunday Dec 27",
  appleWebApp: { capable: true, title: "Pub Golf", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0a0f0c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>
        <GameProvider>
          <Gate>
            <Overlays />
            <main className="wrap">{children}</main>
            <BottomNav />
          </Gate>
        </GameProvider>
      </body>
    </html>
  );
}
