import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Poppins } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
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
      <body className="min-h-full flex flex-col bg-[#FBFBFB] text-[#151419]">{children}</body>
    </html>
  );
}
