// components/dashboard/DashboardWidget.tsx
import React from "react";
import { MaterialIcon } from "./MaterialIcon";

interface DashboardWidgetProps {
  id?: string;
  title: string;
  subtitle?: string;
  icon?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function DashboardWidget({
  id,
  title,
  subtitle,
  icon,
  headerAction,
  children,
  className = "",
}: DashboardWidgetProps) {
  return (
    <section
      id={id}
      data-voice-section={`${title}${subtitle ? `. ${subtitle}` : ""}`}
      className={`bg-white rounded-[20px] border border-[#E4E2F2] p-5 sm:p-6 shadow-[0_6px_24px_rgba(60,40,160,0.04)] space-y-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {icon && (
            <span className="w-10 h-10 rounded-[12px] bg-[#F1EEFF] text-[#4330AB] grid place-items-center shrink-0 mt-0.5">
              <MaterialIcon name={icon} className="text-[22px]" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-[19px] sm:text-[20px] font-bold text-[#1C1A27] leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[15px] text-[#474553] mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>

      <div>{children}</div>
    </section>
  );
}
