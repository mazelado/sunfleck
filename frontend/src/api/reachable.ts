import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

/**
 * Whether Sunfleck answered the last request sent to it. "Offline" means it can't be reached,
 * not only that the phone has no network: behind a VPN, the phone is online but the server
 * isn't there. Any answer counts, even an error: only a request that gets none is offline.
 *
 * It's TanStack Query's `onlineManager`, which by default only follows the phone's network
 * (which it still does too): care kept while offline is sent when it says the app is online
 * again (careQueue.ts), and pages ask again for what they show.
 */
export function noteReachable(answered: boolean) {
  onlineManager.setOnline(answered);
}

/** Whether Sunfleck answered the last request sent to it. */
export function useReachable(): boolean {
  return useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline(),
  );
}
