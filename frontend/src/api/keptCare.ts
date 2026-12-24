import type { Mutation, QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import type { Me } from "./accounts";
import { CARE, type CareToSend, sendCare } from "./careQueue";
import { ApiError } from "./errors";

/**
 * Care kept on this phone, for the person who logged it: care waiting to be sent (Sunfleck
 * couldn't be reached), and care Sunfleck refused when it was finally sent ("not sent"), with
 * why, so it's never dropped without them knowing.
 *
 * It's written down from what happens to the care's mutations (careQueue.ts): kept when one
 * pauses, gone when it's sent, "not sent" when it's refused. When that person is signed in, care
 * still waiting is sent again, e.g. after the app was closed. It's in the browser's storage, one
 * list per person, so it's only ever sent as them.
 */
export interface KeptCare {
  care: CareToSend;
  /** Why Sunfleck refused it, when it did. */
  notSent?: { code: string; message: string };
}

const PREFIX = "sunfleck-kept-care-";
const listeners = new Set<() => void>();
const lists = new Map<number, { text: string | null; list: KeptCare[] }>();

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** The care kept for a person, oldest first. */
export function keptCare(userId: number): KeptCare[] {
  let text: string | null;
  try {
    text = storage()?.getItem(PREFIX + String(userId)) ?? null;
  } catch {
    text = null;
  }
  const known = lists.get(userId);
  if (known?.text === text) return known.list;
  let list: KeptCare[];
  try {
    list = text ? (JSON.parse(text) as KeptCare[]) : [];
  } catch {
    list = [];
  }
  lists.set(userId, { text, list });
  return list;
}

function keep(userId: number, change: (list: KeptCare[]) => KeptCare[]) {
  const list = change(keptCare(userId));
  try {
    if (list.length) storage()?.setItem(PREFIX + String(userId), JSON.stringify(list));
    else storage()?.removeItem(PREFIX + String(userId));
  } catch {
    // Storage full or turned off: it's still sent while the app stays open.
  }
  for (const listener of listeners) listener();
}

const idOf = (kept: KeptCare) => kept.care.care.id;

function upsert(userId: number, care: CareToSend, notSent?: KeptCare["notSent"]) {
  keep(userId, (list) => {
    const at = list.findIndex((kept) => idOf(kept) === care.care.id);
    const entry: KeptCare = notSent ? { care, notSent } : { care };
    if (at === -1) return [...list, entry];
    return list.map((kept, index) => (index === at ? entry : kept));
  });
}

/** Forget kept care: discarded, or sent. */
export function forgetCare(userId: number, careId: string) {
  keep(userId, (list) => list.filter((kept) => idOf(kept) !== careId));
}

/**
 * Take back care that's kept and not sent yet, so it never is. False when it's too late: it's
 * being sent, or was. (Sunfleck may have logged it already if only its answer was lost; it's then
 * in the plant's history.)
 */
export function takeBackCare(queryClient: QueryClient, careId: string): boolean {
  const userId = signedIn(queryClient);
  // Refused meanwhile: it isn't logged, and won't be.
  if (
    userId !== undefined &&
    keptCare(userId).some((kept) => idOf(kept) === careId && kept.notSent)
  ) {
    forgetCare(userId, careId);
    return true;
  }
  const cache = queryClient.getMutationCache();
  const mutation = cache
    .findAll({ mutationKey: [CARE], status: "pending" })
    .find((each) => (each.state.variables as CareToSend).care.id === careId);
  if (!mutation?.state.isPaused) return false;
  cache.remove(mutation);
  if (userId !== undefined) forgetCare(userId, careId);
  return true;
}

/** Send care again that Sunfleck refused, e.g. once the reason is dealt with. */
export function sendAgain(queryClient: QueryClient, userId: number, kept: KeptCare) {
  upsert(userId, kept.care);
  sendCare(queryClient, kept.care);
}

/** Signed out on the server: the care waits until they sign in again, rather than failing. */
const SIGNED_OUT = new Set(["not_authenticated"]);

function follow(mutation: Mutation, userId: number) {
  const care = mutation.state.variables as CareToSend | undefined;
  if (!care) return;
  const known = keptCare(userId).some((kept) => idOf(kept) === care.care.id);
  const { status, isPaused, error } = mutation.state;
  if (status === "pending" && isPaused) upsert(userId, care);
  else if (status === "success" && known) forgetCare(userId, care.care.id);
  // Refused as it was logged, it's shown then and there (only kept care is listed).
  else if (status === "error" && known) {
    const code = error instanceof ApiError ? error.code : "unexpected";
    if (!SIGNED_OUT.has(code)) upsert(userId, care, { code, message: error?.message ?? "" });
  }
}

/** Send what's waiting for this person, unless it's already being sent. */
function sendWaiting(queryClient: QueryClient, userId: number) {
  const sending = new Set(
    queryClient
      .getMutationCache()
      .findAll({ mutationKey: [CARE], status: "pending" })
      .map((mutation) => (mutation.state.variables as CareToSend).care.id),
  );
  for (const kept of keptCare(userId)) {
    if (!kept.notSent && !sending.has(idOf(kept))) sendCare(queryClient, kept.care);
  }
}

const ME_HASH = JSON.stringify(["me"]);
const signedIn = (queryClient: QueryClient) => queryClient.getQueryData<Me | null>(["me"])?.id;

/** Send what's waiting for whoever is signed in again, e.g. when signing out failed. */
export function sendKeptCare(queryClient: QueryClient) {
  const userId = signedIn(queryClient);
  if (userId !== undefined) sendWaiting(queryClient, userId);
}

/**
 * Keep care for whoever is signed in, and send what was kept for them: now, and whenever
 * someone signs in. Returns a function that stops.
 */
export function startKeptCare(queryClient: QueryClient): () => void {
  let sentFor: number | undefined;
  const whenSignedIn = () => {
    const userId = signedIn(queryClient);
    if (userId === sentFor) return;
    sentFor = userId;
    if (userId !== undefined) sendWaiting(queryClient, userId);
  };
  const stopMutations = queryClient.getMutationCache().subscribe(({ mutation }) => {
    const userId = signedIn(queryClient);
    if (mutation?.options.mutationKey?.[0] === CARE && userId !== undefined)
      follow(mutation as Mutation, userId);
  });
  const stopQueries = queryClient.getQueryCache().subscribe(({ query }) => {
    if (query.queryHash === ME_HASH) whenSignedIn();
  });
  whenSignedIn();
  return () => {
    stopMutations();
    stopQueries();
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The care kept for whoever is signed in, oldest first. */
export function useKeptCare(): KeptCare[] {
  const queryClient = useQueryClient();
  const userId = signedIn(queryClient);
  return useSyncExternalStore(subscribe, () => (userId === undefined ? NONE : keptCare(userId)));
}

const NONE: KeptCare[] = [];
