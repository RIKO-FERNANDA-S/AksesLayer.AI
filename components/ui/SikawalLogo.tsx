// components/ui/SikawalLogo.tsx
import React from "react";

type SikawalLogoProps = {
  variant?: "horizontal" | "compact" | "vertical";
  showSubtitle?: boolean;
  dark?: boolean;
  className?: string;
};

/**
 * Logo resmi SIKAWAL sesuai Panduan Posisi & Variasi Logo:
 * Atap rumah pelindung (#312C68), dekapan perisai-hati ungu (#7B35A6),
 * dan tiga siluet keluarga (#2E2965, #7B35A6, #C9B6E4).
 */
export function SikawalEmblem({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Atap rumah pelindung (deep navy-indigo) */}
      <path
        d="M6 27.5L32 7.5L58 27.5L54.2 31.3L32 14.2L9.8 31.3L6 27.5Z"
        fill="#312C68"
      />

      {/* Dekapan perisai-hati ungu kiri & kanan */}
      <path
        d="M15.8 27.6C12.2 32.8 13.1 41.2 18.8 47.4C22.8 51.7 27.5 55.0 32 57.6C36.5 55.0 41.2 51.7 45.2 47.4C50.9 41.2 51.8 32.8 48.2 27.6L44.1 30.8C46.5 34.4 45.8 40.3 41.5 44.8C38.5 48.0 35.1 50.4 32 52.3C28.9 50.4 25.5 48.0 22.5 44.8C18.2 40.3 17.5 34.4 19.9 30.8L15.8 27.6Z"
        fill="#7B35A6"
      />

      {/* Siluet kiri (pendamping / ayah, deep indigo) */}
      <circle cx="25.2" cy="27.2" r="3.6" fill="#2E2965" />
      <path
        d="M19.5 36.8C19.5 33.4 22.0 31.4 25.0 31.4C27.5 31.4 29.0 32.8 29.6 34.6C27.8 35.8 26.8 37.8 26.8 40.4V45.3C24.2 43.7 21.8 41.4 20.3 39.2C19.8 38.4 19.5 37.6 19.5 36.8Z"
        fill="#2E2965"
      />

      {/* Siluet kanan (ibu / lansia bersanggul, vibrant purple) */}
      <circle cx="38.2" cy="28.3" r="3.3" fill="#7B35A6" />
      <circle cx="41.8" cy="27.2" r="1.6" fill="#7B35A6" />
      <path
        d="M44.3 37.2C44.3 34.0 41.9 32.2 39.1 32.2C36.9 32.2 35.5 33.3 34.8 34.8C36.6 36.0 37.5 38.0 37.5 40.6V45.1C40.1 43.5 42.3 41.3 43.7 39.2C44.1 38.5 44.3 37.9 44.3 37.2Z"
        fill="#7B35A6"
      />

      {/* Siluet tengah (warga rentan / anak / lansia, soft lavender) */}
      <circle cx="32" cy="34.2" r="3.2" fill="#C9B6E4" />
      <path
        d="M27.3 43.2C27.3 39.8 29.3 37.9 32 37.9C34.7 37.9 36.7 39.8 36.7 43.2V46.6C35.1 47.9 33.5 49.0 32 49.9C30.5 49.0 28.9 47.9 27.3 46.6V43.2Z"
        fill="#C9B6E4"
      />
    </svg>
  );
}

export function SikawalLogo({
  variant = "horizontal",
  showSubtitle = true,
  dark = false,
  className = "",
}: SikawalLogoProps) {
  if (variant === "compact") {
    return (
      <span
        className={`inline-flex items-center justify-center w-11 h-11 rounded-[14px] bg-[#F1EEFF] ${className}`}
      >
        <SikawalEmblem size={34} />
      </span>
    );
  }

  if (variant === "vertical") {
    return (
      <span className={`inline-flex flex-col items-center text-center ${className}`}>
        <SikawalEmblem size={64} />
        <span
          className={`mt-1.5 font-extrabold text-[24px] leading-none tracking-[0.02em] ${
            dark ? "text-white" : "text-[#25273D]"
          }`}
        >
          SIKAWAL
        </span>
        {showSubtitle && (
          <span
            className={`mt-1 text-[12px] font-semibold leading-tight ${
              dark ? "text-[#D9D4F5]" : "text-[#3B3278]"
            }`}
          >
            Siaga &amp; Kawal Warga Rentan
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <SikawalEmblem size={42} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-extrabold text-[22px] tracking-[0.02em] ${
            dark ? "text-white" : "text-[#25273D]"
          }`}
        >
          SIKAWAL
        </span>
        {showSubtitle && (
          <span
            className={`mt-0.5 text-[11px] font-semibold tracking-[0.01em] ${
              dark ? "text-[#D9D4F5]" : "text-[#3B3278]"
            }`}
          >
            Siaga &amp; Kawal Warga Rentan
          </span>
        )}
      </span>
    </span>
  );
}
