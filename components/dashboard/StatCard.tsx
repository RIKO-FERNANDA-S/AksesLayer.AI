// components/dashboard/StatCard.tsx
import React from "react";
import { MaterialIcon } from "./MaterialIcon";

type StatTone = "primary" | "danger" | "warning" | "safe";

interface StatCardProps {
  label: string;
  value: string | number;
  unit?: string;
  hint?: string;
  icon: string;
  tone?: StatTone;
}

const TONE_STYLES: Record<
  StatTone,
  { iconBox: string; valueText: string; hintPill: string }
> = {
  primary: {
    iconBox: "bg-[#F1EEFF] text-[#4330AB]",
    valueText: "text-[#1C1A27]",
    hintPill: "bg-[#F1EEFF] text-[#4330AB]",
  },
  danger: {
    iconBox: "bg-[#FEE2E2] text-[#DC2626]",
    valueText: "text-[#DC2626]",
    hintPill: "bg-[#FEE2E2] text-[#991B1B]",
  },
  warning: {
    iconBox: "bg-[#FEF3C7] text-[#D97706]",
    valueText: "text-[#B45309]",
    hintPill: "bg-[#FEF3C7] text-[#92400E]",
  },
  safe: {
    iconBox: "bg-[#ECF7EE] text-[#166534]",
    valueText: "text-[#166534]",
    hintPill: "bg-[#ECF7EE] text-[#166534]",
  },
};

export function StatCard({
  label,
  value,
  unit,
  hint,
  icon,
  tone = "primary",
}: StatCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <div
      data-voice-section={`Kartu ${label}, nilai ${value}${unit ? ` ${unit}` : ""}${hint ? `. ${hint}` : ""}`}
      className="bg-white rounded-[20px] border border-[#E4E2F2] hover:border-[#5B4BC4] p-5 transition-colors shadow-[0_4px_20px_rgba(60,40,160,0.03)] flex flex-col justify-between gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[15px] font-bold text-[#474553] leading-snug">
          {label}
        </span>
        <span
          className={`w-10 h-10 rounded-[12px] grid place-items-center shrink-0 ${styles.iconBox}`}
        >
          <MaterialIcon name={icon} className="text-[22px]" />
        </span>
      </div>

      <div className="flex items-baseline gap-1.5">
        <span
          className={`text-[32px] sm:text-[36px] font-extrabold leading-none tabular-nums ${styles.valueText}`}
        >
          {value}
        </span>
        {unit && (
          <span className="text-[15px] font-bold text-[#474553]">{unit}</span>
        )}
      </div>

      {hint && (
        <div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[13px] font-bold ${styles.hintPill}`}
          >
            {hint}
          </span>
        </div>
      )}
    </div>
  );
}
