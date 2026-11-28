// src/components/landing/Hero.tsx
"use client";

import React from "react";
import { motion } from "framer-motion";
import { CTAButtons } from "./CTAButtons";

const EASE_CUSTOM = [0.76, 0, 0.24, 1] as const;

interface HeroProps {
  onStartTour: () => void;
  isTourActive?: boolean;
  headlineWord1?: string;
  headlineWord2?: string;
  headlineWord3?: string;
  headlineWord4?: string;
  subtext?: string;
}

export function Hero({
  onStartTour,
  isTourActive = false,
  headlineWord1 = "We",
  headlineWord2 = "flash",
  headlineWord3 = "Your",
  headlineWord4 = "Business.",
  subtext = "Wir bringen deinen Auftritt auf das Niveau deines Unternehmens: Websites, die deine Zielgruppe flashen und planbar Anfragen bringen.",
}: HeroProps) {
  // Word reveal animation variant
  const wordVariant = {
    hidden: { y: "115%", opacity: 0 },
    visible: (customDelay: number) => ({
      y: "0%",
      opacity: 1,
      transition: {
        duration: 0.75,
        delay: customDelay,
        ease: EASE_CUSTOM,
      },
    }),
  };

  // Badge & Video reveal variant
  const inlineMediaVariant = {
    hidden: { scale: 0.8, opacity: 0 },
    visible: (customDelay: number) => ({
      scale: 1,
      opacity: 1,
      transition: {
        duration: 0.6,
        delay: customDelay,
        ease: EASE_CUSTOM,
      },
    }),
  };

  return (
    <section
      id="main-content"
      className="relative min-h-screen flex flex-col justify-between pt-24 sm:pt-32 pb-8 sm:pb-12 px-5 sm:px-10 lg:px-14 max-w-[1440px] mx-auto w-full"
    >
      {/* Subtle Ambient Glow behind Hero */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[300px] sm:w-[650px] h-[300px] sm:h-[650px] bg-[radial-gradient(ellipse_at_center,rgba(26,135,80,0.18)_0%,rgba(11,15,16,0)_70%)] pointer-events-none -z-10" />

      {/* Monumental 3-Row Fluid Headline */}
      <div className="my-auto py-8 sm:py-12 select-none flex flex-col justify-center gap-1 sm:gap-2">
        {/* Row 1: "We flash" + Badge "5,0 ★★★★★" */}
        <div className="text-left flex flex-wrap items-baseline gap-x-3 sm:gap-x-5">
          <div className="overflow-hidden inline-block">
            <motion.span
              custom={0.08}
              variants={wordVariant}
              initial="hidden"
              animate="visible"
              className="inline-block text-[clamp(2.8rem,9vw,9.5rem)] font-black uppercase tracking-[-0.04em] leading-[0.88] text-white"
            >
              {headlineWord1}
            </motion.span>
          </div>

          <div className="overflow-hidden inline-block">
            <motion.span
              custom={0.16}
              variants={wordVariant}
              initial="hidden"
              animate="visible"
              className="inline-block text-[clamp(2.8rem,9vw,9.5rem)] font-black uppercase tracking-[-0.04em] leading-[0.88] text-white"
            >
              {headlineWord2}
            </motion.span>
          </div>

          {/* Inline Rating Badge Pill */}
          <motion.div
            custom={0.28}
            variants={inlineMediaVariant}
            initial="hidden"
            animate="visible"
            className="inline-flex items-center gap-1.5 bg-[#101617]/90 border border-white/20 px-3 sm:px-4 py-1 sm:py-1.5 rounded-full shadow-lg align-baseline my-auto"
          >
            <span className="text-xs sm:text-sm font-black text-white">5,0</span>
            <span className="text-xs sm:text-sm text-amber-400 tracking-widest font-mono">
              ★★★★★
            </span>
          </motion.div>
        </div>

        {/* Row 2: "Your" + Inline Video + 3D Preview */}
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-3 sm:gap-6 my-1 sm:my-2 pl-0 sm:pl-16 md:pl-28 lg:pl-36">
          <div className="overflow-hidden inline-block">
            <motion.span
              custom={0.24}
              variants={wordVariant}
              initial="hidden"
              animate="visible"
              className="inline-block text-[clamp(2.8rem,9vw,9.5rem)] font-black uppercase tracking-[-0.04em] leading-[0.88] text-white"
            >
              {headlineWord3}
            </motion.span>
          </div>

          {/* Inline MP4 Video (aligned to font height) */}
          <motion.div
            custom={0.34}
            variants={inlineMediaVariant}
            initial="hidden"
            animate="visible"
            className="relative inline-flex items-center justify-center overflow-hidden rounded-2xl sm:rounded-3xl border border-white/20 shadow-2xl h-11 sm:h-18 lg:h-24 w-20 sm:w-32 lg:w-44 flex-shrink-0 bg-black align-middle"
          >
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              poster="https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=300&q=80"
              className="w-full h-full object-cover"
            >
              <source
                src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
                type="video/mp4"
              />
            </video>
            {/* Live Indicator Dot */}
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          </motion.div>
        </div>

        {/* Row 3: "Business." (Right Aligned) */}
        <div className="flex justify-end text-right">
          <div className="overflow-hidden inline-block">
            <motion.h1
              custom={0.32}
              variants={wordVariant}
              initial="hidden"
              animate="visible"
              className="inline-block text-[clamp(2.8rem,9vw,9.5rem)] font-black uppercase tracking-[-0.04em] leading-[0.88] text-white"
            >
              {headlineWord4}
            </motion.h1>
          </div>
        </div>
      </div>

      {/* Hero Bottom Row: Narrative Copy (Left) + Dual Action Buttons (Right) */}
      <div className="pt-6 sm:pt-8 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
        {/* Left Narrative Copy (Fade-up 0.6s) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4, ease: EASE_CUSTOM }}
          className="lg:col-span-6 text-left"
        >
          <p className="text-xs sm:text-sm md:text-base text-white/70 leading-relaxed max-w-[45ch] font-normal">
            {subtext}
          </p>
        </motion.div>

        {/* Right Dual Action Buttons */}
        <div className="lg:col-span-6 flex justify-start lg:justify-end">
          <CTAButtons
            onStartTour={onStartTour}
            isTourActive={isTourActive}
          />
        </div>
      </div>
    </section>
  );
}
