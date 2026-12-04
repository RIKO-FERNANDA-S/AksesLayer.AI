// components/pwa/PwaRegistrar.tsx
"use client";

import { useEffect } from "react";

const WARGA_TAB_URLS = [
  "/warga",
  "/warga/periksa",
  "/warga/panduan",
  "/warga/catatan",
  "/warga/riwayat",
  "/warga/pengaturan",
  "/login",
];

const RT_TAB_URLS = [
  "/dashboard/rt",
  "/dashboard/rt/peta",
  "/dashboard/rt/prioritas",
  "/dashboard/rt/laporan",
  "/login",
];

const BPBD_TAB_URLS = [
  "/dashboard/bpbd",
  "/dashboard/bpbd/analitik",
  "/dashboard/bpbd/klaster",
  "/login",
];

export function getWarmUrlsForPath(pathname: string): string[] {
  if (pathname.startsWith("/dashboard/rt")) return RT_TAB_URLS;
  if (pathname.startsWith("/dashboard/bpbd")) return BPBD_TAB_URLS;
  if (pathname.startsWith("/warga")) return WARGA_TAB_URLS;
  return ["/", "/login", "/warga", "/warga/panduan"];
}

export async function warmPwaRoutesForPath(pathname: string) {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !navigator.onLine
  ) {
    return;
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    const worker = reg.active || navigator.serviceWorker.controller;
    if (worker) {
      worker.postMessage({
        type: "CACHE_ROUTES",
        urls: getWarmUrlsForPath(pathname),
      });
    }
  } catch {
    // Abaikan error sinkronisasi cache rute
  }
}

export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const registerSw = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await warmPwaRoutesForPath(window.location.pathname || "/");
      } catch {
        // Abaikan kegagalan registrasi SW agar aplikasi tetap berjalan normal
      }
    };

    if (document.readyState === "complete") {
      void registerSw();
    } else {
      window.addEventListener("load", registerSw, { once: true });
      return () => window.removeEventListener("load", registerSw);
    }
  }, []);

  return null;
}
