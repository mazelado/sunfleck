import { useSyncExternalStore } from "react";

/**
 * Whether Sunfleck answered the last request sent to it. "Offline" means it can't be reached,
 * not only that the phone has no network: behind a VPN, the phone is online but the server
 * isn't there. Any answer counts, even an error: only a request that gets none is offline.
 */
let reachable = true;
const listeners = new Set<() => void>();

export function noteReachable(answered: boolean) {
  if (answered === reachable) return;
  reachable = answered;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether Sunfleck answered the last request sent to it. */
export function useReachable(): boolean {
  return useSyncExternalStore(subscribe, () => reachable);
}

// The phone says it has lost its network: no request is sent until it's back (TanStack Query
// pauses them), so none could find out.
window.addEventListener("offline", () => {
  noteReachable(false);
});
