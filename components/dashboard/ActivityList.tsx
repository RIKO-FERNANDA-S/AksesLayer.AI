// components/dashboard/ActivityList.tsx
import React from "react";
import { MaterialIcon } from "./MaterialIcon";

export interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  meta?: string;
  statusLabel: string;
  statusTone: "safe" | "warning" | "danger" | "neutral";
  icon: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ActivityListProps {
  items: ActivityItem[];
  emptyTitle: string;
  emptyDescription: string;
}

const STATUS_BADGE: Record<ActivityItem["statusTone"], string> = {
  safe: "bg-[#ECF7EE] text-[#166534] border-[#B7E0C0]",
  warning: "bg-[#FEF3C7] text-[#92400E] border-[#D97706]",
  danger: "bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]",
  neutral: "bg-[#F1EEFF] text-[#4330AB] border-[#E4E2F2]",
};

export function ActivityList({
  items,
  emptyTitle,
  emptyDescription,
}: ActivityListProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-[16px] border border-dashed border-[#C9C4D5] bg-[#FBFBFB] p-6 text-center space-y-1.5">
        <span className="w-11 h-11 rounded-full bg-[#F1EEFF] text-[#4330AB] inline-grid place-items-center">
          <MaterialIcon name="history" className="text-[22px]" />
        </span>
        <p className="text-[17px] font-bold text-[#1C1A27]">{emptyTitle}</p>
        <p className="text-[15px] text-[#474553]">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-[#E4E2F2]">
      {items.map((item) => (
        <li
          key={item.id}
          className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-[12px] bg-[#F1EEFF] text-[#4330AB] grid place-items-center shrink-0 mt-0.5">
              <MaterialIcon name={item.icon} className="text-[20px]" />
            </span>
            <div className="min-w-0">
              <p className="text-[16px] font-bold text-[#1C1A27] leading-snug">
                {item.title}
              </p>
              <p className="text-[14px] text-[#474553] mt-0.5">
                {item.subtitle}
                {item.meta ? ` • ${item.meta}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 sm:justify-end">
            <span
              className={`px-3 py-1 rounded-full border text-[13px] font-bold ${STATUS_BADGE[item.statusTone]}`}
            >
              {item.statusLabel}
            </span>
            {item.actionLabel && item.onAction && (
              <button
                type="button"
                onClick={item.onAction}
                className="min-h-[40px] px-3.5 rounded-full border border-[#4330AB] bg-white hover:bg-[#4330AB] text-[#4330AB] hover:text-white text-[14px] font-bold transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
              >
                {item.actionLabel}
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
