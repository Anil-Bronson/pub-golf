import type { Metadata, Viewport } from "next";
import "./globals.css";
import BottomNav from "@/components/BottomNav";
import Gate from "@/components/Gate";

export const metadata: Metadata = {
  title: "Anil's Birthday Pub Golf ⛳",
  description: "Lower Lonsdale · Sunday Dec 27",
  appleWebApp: { capable: true, title: "Pub Golf", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0c1a12",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Gate>
          <main className="wrap">{children}</main>
          <BottomNav />
        </Gate>
      </body>
    </html>
  );
}
