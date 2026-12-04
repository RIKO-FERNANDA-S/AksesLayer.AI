// hooks/useNetworkStatus.ts
"use client";

import { useSyncExternalStore } from "react";

function getOnlineSnapshot(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}

function getServerOnlineSnapshot(): boolean {
  return true;
}

function subscribeNetwork(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function useNetworkStatus() {
  const isOnline = useSyncExternalStore(
    subscribeNetwork,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
  return { isOnline };
}
