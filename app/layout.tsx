import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "KAWAL.AI — Mitigasi Bencana Inklusif untuk Lansia & Difabel",
  description:
    "Platform audit spasial jalur evakuasi ramah lansia & disabilitas dengan AI zero-hallucination standar BNPB & PUPR.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0b0f10] text-[#f3f4f1]">
        {children}
      </body>
    </html>
  );
}
