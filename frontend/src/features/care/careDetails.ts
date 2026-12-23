import { useSyncExternalStore } from "react";

import type { CareEvent } from "../../api/care";

/**
 * Care just logged in one tap, opened again to add details or change its day. Kept outside the
 * component that logged it: on Today, a row folds away as soon as its care is done.
 */
interface OpenCareDetails {
  plantId: number;
  event: CareEvent;
}

/** Several plants just watered together, to say how each one's soil was. */
interface OpenSoilCheck {
  events: CareEvent[];
  /** The plants' names, by id. */
  names: Map<number, string>;
}

type Open = OpenCareDetails | OpenSoilCheck;

let current: Open | null = null;
const listeners = new Set<() => void>();

function set(next: Open | null) {
  current = next;
  listeners.forEach((listener) => {
    listener();
  });
}

export function openCareDetails(plantId: number, event: CareEvent) {
  set({ plantId, event });
}

export function openSoilCheck(events: CareEvent[], names: Map<number, string>) {
  set({ events, names });
}

export function closeCareDetails() {
  set(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOpenCareDetails(): Open | null {
  return useSyncExternalStore(subscribe, () => current);
}
