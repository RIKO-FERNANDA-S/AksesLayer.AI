// src/components/landing/LogoMarquee.tsx
"use client";

import React from "react";
import { motion } from "framer-motion";

const CLIENT_LOGOS = [
  "NEXT VENTURES",
  "HYPERION AI",
  "PERYTON FILM",
  "DERMETICS",
  "SP AKADEMIE",
  "SOLARIS CAPITAL",
  "NEO CREATIVE",
  "AURA HEALTH",
];

export function LogoMarquee() {
  return (
    <section id="showcase" className="relative py-16 sm:py-24 bg-[#0e1415] border-t border-white/10">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 sm:mb-14">
          <div>
            <span className="text-xs uppercase font-mono tracking-widest text-emerald-400 font-bold block mb-2">
              Referenzen &amp; Ergebnisse
            </span>
            <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
              100+ Projekte umgesetzt.
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-white/60 max-w-md">
            Websites, die nicht nur beeindrucken, sondern planbar Anfragen, Leads und messbaren Umsatz generieren.
          </p>
        </div>

        {/* Big Video Showcase Card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative w-full h-[260px] sm:h-[460px] lg:h-[600px] rounded-3xl overflow-hidden border border-white/15 shadow-2xl mb-14 bg-black group"
        >
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="none"
            poster="https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1600&q=80"
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-102"
          >
            <source
              src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
              type="video/mp4"
            />
          </video>
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-6 sm:p-10">
            <div>
              <span className="bg-white/20 backdrop-blur-md text-white text-[10px] sm:text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                Showcase Reel 2026
              </span>
              <p className="text-xl sm:text-3xl font-extrabold text-white mt-2">
                Crafting Digital Masterpieces That Convert.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Client Logos Header */}
        <div className="text-center mb-6">
          <p className="text-xs uppercase font-mono tracking-widest text-white/40 font-semibold">
            Vertraut von innovativen Unternehmen deutschlandweit
          </p>
        </div>

        {/* Infinite Logo Marquee Strip (Duplicated Twice) */}
        <div className="relative w-full overflow-hidden py-4 border-y border-white/10 [mask-image:linear-gradient(to_right,transparent,black_15%,black_85%,transparent)]">
          <div className="animate-marquee flex items-center gap-12 sm:gap-16 whitespace-nowrap">
            {/* List 1 */}
            {CLIENT_LOGOS.map((name, i) => (
              <span
                key={`logo-1-${i}`}
                className="text-sm sm:text-base font-black tracking-wider text-white/60 hover:text-white hover:opacity-100 transition-all cursor-pointer grayscale hover:grayscale-0"
              >
                {name}
              </span>
            ))}
            {/* List 2 (Duplicate for Seamless Loop) */}
            {CLIENT_LOGOS.map((name, i) => (
              <span
                key={`logo-2-${i}`}
                className="text-sm sm:text-base font-black tracking-wider text-white/60 hover:text-white hover:opacity-100 transition-all cursor-pointer grayscale hover:grayscale-0"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
