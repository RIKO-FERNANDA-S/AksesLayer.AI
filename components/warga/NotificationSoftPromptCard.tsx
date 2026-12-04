// components/warga/NotificationSoftPromptCard.tsx
"use client";

import React, { useState, useSyncExternalStore } from "react";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";
import {
  getNotificationSupportState,
  requestNotificationPermission,
  type NotificationSupportState,
} from "@/lib/notifications";

function subscribeNothing(): () => void {
  return () => {};
}

export function NotificationSoftPromptCard() {
  const initialSupport = useSyncExternalStore<NotificationSupportState>(
    subscribeNothing,
    getNotificationSupportState,
    () => "default"
  );
  const [overrideState, setOverrideState] =
    useState<NotificationSupportState | null>(null);
  const [requesting, setRequesting] = useState(false);

  const permState = overrideState ?? initialSupport;

  const handleEnableNotifications = async () => {
    setRequesting(true);
    const nextState = await requestNotificationPermission();
    setOverrideState(nextState);
    setRequesting(false);
  };

  return (
    <section
      aria-labelledby="soft-prompt-notif-heading"
      data-voice-section="Bagian Izin Notifikasi Peringatan Darurat RT dan BMKG. Aktifkan pemberitahuan agar peringatan darurat tetap muncul meski layar HP tidak sedang dibuka."
      className="bg-white rounded-[20px] border border-[#E4E2F2] p-5 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={`w-10 h-10 rounded-[12px] grid place-items-center shrink-0 ${
              permState === "granted"
                ? "bg-[#ECF7EE] text-[#166534]"
                : "bg-[#F1EEFF] text-[#4330AB]"
            }`}
          >
            <MaterialIcon
              name={
                permState === "granted"
                  ? "notifications_active"
                  : "notifications"
              }
              className="text-[22px]"
            />
          </span>
          <div>
            <h3
              id="soft-prompt-notif-heading"
              className="text-[18px] font-bold text-[#1C1A27]"
            >
              Peringatan Darurat RT &amp; BMKG
            </h3>
            <p className="text-[15px] text-[#474553] mt-0.5">
              Terima peringatan darurat di perangkat Anda saat pengurus RT atau
              simulasi BMKG diaktifkan.
            </p>
          </div>
        </div>

        {permState === "granted" && (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold">
            <MaterialIcon name="check_circle" className="text-[18px]" />
            <span>Notifikasi Aktif</span>
          </span>
        )}
      </div>

      {permState === "default" && (
        <button
          type="button"
          disabled={requesting}
          onClick={handleEnableNotifications}
          className="min-h-[52px] px-6 rounded-full bg-[#4330AB] hover:bg-[#312C68] disabled:opacity-60 text-white font-bold text-[16px] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <MaterialIcon name="notifications_active" className="text-[20px]" />
          <span>
            {requesting
              ? "Meminta Izin..."
              : "Aktifkan Peringatan Darurat RT & BMKG"}
          </span>
        </button>
      )}

      {permState === "denied" && (
        <div
          role="status"
          className="p-3.5 rounded-[14px] bg-[#FEF3C7] border border-[#D97706] text-[#92400E] text-[15px] font-semibold space-y-1"
        >
          <p className="font-bold">Izin notifikasi saat ini diblokir browser.</p>
          <p>
            Cara mengaktifkan ulang: ketuk ikon gembok/pengaturan di sebelah
            alamat website browser Anda &rarr; pilih{" "}
            <strong>Izin Notifikasi</strong> &rarr; ubah menjadi{" "}
            <strong>Izinkan</strong>, lalu muat ulang halaman.
          </p>
        </div>
      )}

      {(permState === "ios_non_pwa" || permState === "unsupported") && (
        <div
          role="status"
          className="p-3.5 rounded-[14px] bg-[#F1EEFF] border border-[#C9C4D5] text-[#4330AB] text-[15px] font-semibold space-y-1"
        >
          <p className="font-bold">
            Notifikasi browser belum aktif langsung di mode ini.
          </p>
          <p>
            Untuk pengguna iPhone/iPad atau browser seluler, silakan lakukan{" "}
            <strong>Add to Home Screen</strong> (Tambahkan ke Layar Utama)
            terlebih dahulu dari menu Bagikan browser, lalu buka SIKAWAL dari
            ikon aplikasi di layar utama.
          </p>
        </div>
      )}
    </section>
  );
}
