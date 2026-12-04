// lib/notifications.ts
"use client";

export type NotificationSupportState =
  | "default"
  | "granted"
  | "denied"
  | "ios_non_pwa"
  | "unsupported";

export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const matchMediaStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone =
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return Boolean(matchMediaStandalone || iosStandalone);
}

export function getNotificationSupportState(): NotificationSupportState {
  if (typeof window === "undefined") return "default";
  if (isIosDevice() && !isStandalonePwa()) {
    return "ios_non_pwa";
  }
  if (!("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission as NotificationSupportState;
}

export async function requestNotificationPermission(): Promise<NotificationSupportState> {
  const current = getNotificationSupportState();
  if (current === "ios_non_pwa" || current === "unsupported") {
    return current;
  }
  try {
    const result = await window.Notification.requestPermission();
    return result as NotificationSupportState;
  } catch {
    return getNotificationSupportState();
  }
}

/**
 * Mengirim notifikasi sistem khusus melalui ServiceWorkerRegistration.showNotification
 * agar berjalan stabil di Android Chrome / iOS PWA tanpa error `Illegal constructor`
 * dari `new Notification(...)`.
 */
export async function sendSystemNotification(
  title: string,
  body: string
): Promise<boolean> {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }

  if (!navigator.onLine) {
    return false;
  }

  if (!("Notification" in window) || window.Notification.permission !== "granted") {
    return false;
  }

  if (!("serviceWorker" in navigator)) {
    return false;
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg || typeof reg.showNotification !== "function") {
      return false;
    }

    const options: NotificationOptions & { vibrate?: number[] } = {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      vibrate: [300, 150, 300],
      requireInteraction: true,
      tag: "darurat-evakuasi",
      data: { url: "/?mode=evakuasi" },
    };

    await reg.showNotification(title, options);
    return true;
  } catch {
    return false;
  }
}

export const showSystemEmergencyNotification = sendSystemNotification;
