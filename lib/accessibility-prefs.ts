// lib/accessibility-prefs.ts
"use client";

import { useSyncExternalStore } from "react";

export const ACCESSIBILITY_STORAGE_KEY = "sikawal_accessibility_prefs_v1";
const ACCESSIBILITY_SYNC_EVENT = "sikawal-accessibility-sync";

export type TextScaleLevel = "normal" | "large" | "xlarge";

export interface AccessibilityPrefs {
  textScale: TextScaleLevel;
  highContrast: boolean;
  voiceGuide: boolean;
}

export const DEFAULT_ACCESSIBILITY_PREFS: AccessibilityPrefs = {
  textScale: "normal",
  highContrast: false,
  voiceGuide: true,
};

export const SCALE_ORDER: TextScaleLevel[] = ["normal", "large", "xlarge"];

export const SCALE_FONT_PX: Record<TextScaleLevel, string> = {
  normal: "18px",
  large: "20px",
  xlarge: "22px",
};

let cachedRawPrefs: string | null = null;
let cachedParsedPrefs: AccessibilityPrefs = DEFAULT_ACCESSIBILITY_PREFS;

export function getAccessibilityPrefsSnapshot(): AccessibilityPrefs {
  if (typeof window === "undefined") return DEFAULT_ACCESSIBILITY_PREFS;
  try {
    const raw = window.localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
    if (!raw) {
      cachedRawPrefs = null;
      cachedParsedPrefs = DEFAULT_ACCESSIBILITY_PREFS;
      return DEFAULT_ACCESSIBILITY_PREFS;
    }
    if (raw === cachedRawPrefs) return cachedParsedPrefs;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    const textScale: TextScaleLevel = SCALE_ORDER.includes(
      parsed.textScale as TextScaleLevel
    )
      ? (parsed.textScale as TextScaleLevel)
      : "normal";
    cachedRawPrefs = raw;
    cachedParsedPrefs = {
      textScale,
      highContrast: Boolean(parsed.highContrast),
      voiceGuide:
        typeof parsed.voiceGuide === "boolean" ? parsed.voiceGuide : true,
    };
    return cachedParsedPrefs;
  } catch {
    return DEFAULT_ACCESSIBILITY_PREFS;
  }
}

function getServerPrefsSnapshot(): AccessibilityPrefs {
  return DEFAULT_ACCESSIBILITY_PREFS;
}

function subscribePrefs(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === ACCESSIBILITY_STORAGE_KEY) callback();
  };
  const onLocalSync = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(ACCESSIBILITY_SYNC_EVENT, onLocalSync);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(ACCESSIBILITY_SYNC_EVENT, onLocalSync);
  };
}

export function applyAccessibilityToDocument(prefs: AccessibilityPrefs): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-text-scale", prefs.textScale);
  root.style.fontSize = SCALE_FONT_PX[prefs.textScale];
  if (prefs.highContrast) {
    root.classList.add("high-contrast");
  } else {
    root.classList.remove("high-contrast");
  }
}

export function saveAccessibilityPrefs(next: AccessibilityPrefs): void {
  applyAccessibilityToDocument(next);
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(next);
    cachedRawPrefs = raw;
    cachedParsedPrefs = next;
    window.localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, raw);
    window.dispatchEvent(new CustomEvent(ACCESSIBILITY_SYNC_EVENT));
  } catch {
    // Ignore storage error
  }
}

export function useAccessibilityPrefs(): AccessibilityPrefs {
  return useSyncExternalStore(
    subscribePrefs,
    getAccessibilityPrefsSnapshot,
    getServerPrefsSnapshot
  );
}
