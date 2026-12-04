// lib/offline-queue.ts
"use client";

import { useSyncExternalStore } from "react";
import type { CitizenCheckinStatus } from "@/contexts/EmergencyContext";

export const OFFLINE_ACTION_QUEUE_KEY = "offline_action_queue";
const OFFLINE_QUEUE_SYNC_EVENT = "sikawal-offline-queue-sync";

export type OfflineQueuedAction =
  | {
      id: string;
      type: "EMERGENCY_CHECKIN";
      familyCode: string;
      status: Exclude<CitizenCheckinStatus, "BELUM_LAPOR">;
      streetAddress?: string;
      createdAt: string;
    }
  | {
      id: string;
      type: "TOGGLE_STEP";
      householdId: string;
      familyCode: string;
      noteId?: string;
      stepIndex: number;
      scoreAfter: number;
      isResolved: boolean;
      createdAt: string;
    };

const EMPTY_QUEUE: OfflineQueuedAction[] = [];
let cachedRawQueue: string | null = null;
let cachedParsedQueue: OfflineQueuedAction[] = EMPTY_QUEUE;

export function getOfflineQueueSnapshot(): OfflineQueuedAction[] {
  if (typeof window === "undefined") return EMPTY_QUEUE;
  try {
    const raw = window.localStorage.getItem(OFFLINE_ACTION_QUEUE_KEY);
    if (!raw) {
      cachedRawQueue = null;
      cachedParsedQueue = EMPTY_QUEUE;
      return EMPTY_QUEUE;
    }
    if (raw === cachedRawQueue) return cachedParsedQueue;
    const parsed = JSON.parse(raw);
    cachedRawQueue = raw;
    cachedParsedQueue = Array.isArray(parsed) ? parsed : EMPTY_QUEUE;
    return cachedParsedQueue;
  } catch {
    return EMPTY_QUEUE;
  }
}

function getServerQueueSnapshot(): OfflineQueuedAction[] {
  return EMPTY_QUEUE;
}

function subscribeQueue(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === OFFLINE_ACTION_QUEUE_KEY) callback();
  };
  const onLocalSync = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(OFFLINE_QUEUE_SYNC_EVENT, onLocalSync);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(OFFLINE_QUEUE_SYNC_EVENT, onLocalSync);
  };
}

function writeQueue(next: OfflineQueuedAction[]): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(next);
    cachedRawQueue = raw;
    cachedParsedQueue = next;
    window.localStorage.setItem(OFFLINE_ACTION_QUEUE_KEY, raw);
    window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_SYNC_EVENT));
  } catch {
    // Ignore storage quota error
  }
}

export function enqueueOfflineAction(
  action:
    | Omit<Extract<OfflineQueuedAction, { type: "EMERGENCY_CHECKIN" }>, "id" | "createdAt">
    | Omit<Extract<OfflineQueuedAction, { type: "TOGGLE_STEP" }>, "id" | "createdAt">
): void {
  const current = getOfflineQueueSnapshot();
  const nextItem: OfflineQueuedAction = {
    ...action,
    id: `${action.type}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  } as OfflineQueuedAction;
  writeQueue([...current, nextItem]);
}

export function clearOfflineActionQueue(): void {
  writeQueue([]);
}

export async function flushOfflineActionQueue(options?: {
  onCheckinSynced?: (
    familyCode: string,
    status: Exclude<CitizenCheckinStatus, "BELUM_LAPOR">,
    streetAddress?: string
  ) => void;
}): Promise<number> {
  const queue = getOfflineQueueSnapshot();
  if (queue.length === 0) return 0;

  let syncedCount = 0;
  const remaining: OfflineQueuedAction[] = [];

  for (const item of queue) {
    if (item.type === "EMERGENCY_CHECKIN") {
      options?.onCheckinSynced?.(
        item.familyCode,
        item.status,
        item.streetAddress
      );
      syncedCount += 1;
    } else if (item.type === "TOGGLE_STEP") {
      if (!item.noteId) {
        syncedCount += 1;
        continue;
      }
      try {
        const res = await fetch("/api/notes", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            noteId: item.noteId,
            scoreAfter: item.scoreAfter,
            isResolved: item.isResolved,
          }),
        });
        if (res.ok) {
          syncedCount += 1;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
  }

  writeQueue(remaining);
  return syncedCount;
}

export function useOfflineActionQueue(): OfflineQueuedAction[] {
  return useSyncExternalStore(
    subscribeQueue,
    getOfflineQueueSnapshot,
    getServerQueueSnapshot
  );
}
