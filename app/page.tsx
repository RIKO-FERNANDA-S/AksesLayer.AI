// app/page.tsx
"use client";

import React, { useState } from "react";
import { SmoothScrollProvider } from "@/components/landing/SmoothScrollProvider";
import { Header } from "@/components/landing/Header";
import { MenuOverlay } from "@/components/landing/MenuOverlay";
import { Hero } from "@/components/landing/Hero";
import { FeaturePillars } from "@/components/landing/FeaturePillars";
import { InteractiveSimulationSection } from "@/components/landing/InteractiveSimulationSection";
import { EditorialFooter } from "@/components/landing/EditorialFooter";

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <SmoothScrollProvider>
      <div className="min-h-screen bg-[#FAF9F6] text-[#111827] selection:bg-[#B91C1C] selection:text-white relative overflow-x-hidden">
        {/* 1. Sticky Topbar dengan Morphing Burger 48x48px & Skip Link */}
        <Header menuOpen={menuOpen} setMenuOpen={setMenuOpen} />

        {/* 2. Accessible Navigation Drawer (Mendukung tombol Escape) */}
        <MenuOverlay isOpen={menuOpen} onClose={() => setMenuOpen(false)} />

        {/* 3. Hero Editorial (Trust Badge, Split Kinetic Headline, 2 CTA, & 3 Kartu Bottom Preview) */}
        <main>
          <Hero />

          {/* 4. Tiga Pilar Fitur Utama (GSAP ScrollTrigger Reveal) */}
          <FeaturePillars />

          {/* 5. Simulasi Interaktif Skor Before-After & Kartu Instruksi Relawan */}
          <InteractiveSimulationSection />
        </main>

        {/* 6. Editorial High-Contrast Footer */}
        <EditorialFooter />
      </div>
    </SmoothScrollProvider>
  );
}
