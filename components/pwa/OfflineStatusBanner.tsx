// components/pwa/OfflineStatusBanner.tsx
"use client";

import React from "react";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";

interface OfflineStatusBannerProps {
  isOnline: boolean;
  pendingCount?: number;
  syncStatusMessage?: string | null;
}

export function OfflineStatusBanner({
  isOnline,
  pendingCount = 0,
  syncStatusMessage,
}: OfflineStatusBannerProps) {
  if (isOnline && pendingCount === 0 && !syncStatusMessage) {
    return null;
  }

  return (
    <div className="space-y-1">
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#FEF3C7] border-t border-[#D97706] px-4 sm:px-6 lg:px-8 py-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[15px] sm:text-[16px] font-bold text-[#92400E] flex items-center gap-2">
              <MaterialIcon name="wifi_off" className="text-[20px] shrink-0" />
              <span>
                Mode Luring Aktif &mdash; Panduan SOP &amp; Daftar Prioritas
                tetap bisa digunakan tanpa sinyal.
              </span>
            </p>
            {pendingCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#D97706] text-[#92400E] text-[13px] font-bold">
                <MaterialIcon name="schedule_send" className="text-[16px]" />
                <span>
                  Tersimpan di perangkat (menunggu sinyal untuk kirim otomatis)
                </span>
              </span>
            )}
          </div>
        </div>
      )}

      {isOnline && syncStatusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#ECF7EE] border-t border-[#166534] px-4 sm:px-6 lg:px-8 py-2.5"
        >
          <p className="text-[15px] sm:text-[16px] font-bold text-[#166534] flex items-center gap-2">
            <MaterialIcon name="cloud_done" className="text-[20px] shrink-0" />
            <span>{syncStatusMessage}</span>
          </p>
        </div>
      )}
    </div>
  );
}
