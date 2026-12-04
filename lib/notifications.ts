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

export async function showSystemEmergencyNotification(
  title: string,
  body: string
): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    window.Notification.permission !== "granted"
  ) {
    return false;
  }

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          tag: "sikawal-emergency-alert",
        });
        return true;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new window.Notification(title, {
      body,
      icon: "/icons/icon-192.png",
      tag: "sikawal-emergency-alert",
    });
    return true;
  } catch {
    return false;
  }
}
