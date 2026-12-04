import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Atkinson_Hyperlegible_Next, Poppins } from "next/font/google";
import { EmergencyProvider } from "@/contexts/EmergencyContext";
import { VoiceGuideController } from "@/components/warga/VoiceGuideController";
import { FullScreenEvacuationMode } from "@/components/warga/FullScreenEvacuationMode";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4330AB",
};

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "SIKAWAL: Rumah Aman & Relawan RT",
  description:
    "Sistem Kesiapsiagaan Warga Rentan & Evakuasi Lokal. Foto kamar dan pintu rumah, dapatkan panduan sederhana, dan terhubung dengan relawan RT saat darurat.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "SIKAWAL",
    statusBarStyle: "default",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${poppins.variable} ${atkinson.variable} h-full antialiased`}>
      <head>
        {/* Icon font for Material Symbols Outlined (not available through next/font). */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght@400&display=block"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#FBFBFB] text-[#151419]">
        <EmergencyProvider>
          <PwaRegistrar />
          <VoiceGuideController />
          <Suspense fallback={null}>
            <FullScreenEvacuationMode />
          </Suspense>
          {children}
        </EmergencyProvider>
      </body>
    </html>
  );
}
