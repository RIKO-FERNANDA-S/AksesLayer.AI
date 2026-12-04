// components/dashboard/DashboardHeader.tsx
import React from "react";

interface DashboardHeaderProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function DashboardHeader({
  title,
  description,
  action,
}: DashboardHeaderProps) {
  return (
    <div
      data-voice-section={`${title}. ${description}`}
      className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
    >
      <div className="space-y-1 min-w-0">
        <h1 className="text-[26px] sm:text-[32px] font-bold tracking-[-0.02em] leading-[1.15] text-[#1C1A27]">
          {title}
        </h1>
        <p className="text-[16px] sm:text-[17px] text-[#474553]">
          {description}
        </p>
      </div>
      {action && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}
