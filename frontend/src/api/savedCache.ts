import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  type PersistedClient,
  type PersistedQueryClientSaveOptions,
  persistQueryClientSave,
  persistQueryClientSubscribe,
  removeOldestQuery,
} from "@tanstack/query-persist-client-core";
import { hydrate, type Query, type QueryClient } from "@tanstack/react-query";

import { version } from "../../package.json";

/**
 * The saved cache: what the app last loaded, kept in the browser so the app opens without a
 * connection, and shows it as last loaded.
 *
 * What's saved: who's signed in and the setup check (every page waits for them), and the
 * household's plants (Today, the plant list and each plant page opened, which all live under
 * "plants"), places and care types. Not the household's members, invitations or sitter links.
 *
 * It's only for the person signed in: nothing of the household is saved while nobody is, signing
 * in or out starts it afresh (the app resets its cache then), and signing out also deletes it.
 * It's kept for 7 days, and an update of the app starts it afresh, as what the server sends may
 * have changed.
 *
 * Care not sent yet isn't kept here, but on its own, for the person who logged it (keptCare.ts):
 * it's care that really happened, so it outlives an update and sign-out.
 */
const SAVED = new Set<unknown>(["me", "setup", "plants", "sites", "care-types"]);
/** Saved even when nobody is signed in: it doesn't depend on who is. */
const SHARED = "setup";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const KEY = "sunfleck-saved-cache";

function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    // Storage turned off in the browser's settings: nothing is saved.
    return undefined;
  }
}

/**
 * Saved as last loaded: a list that couldn't be refreshed (offline) still has its data, and is
 * saved as it was. Its error isn't saved: it wouldn't survive being written as text.
 */
function asLastLoaded(client: PersistedClient): PersistedClient {
  const queries = client.clientState.queries.map((query) =>
    query.state.status === "error"
      ? { ...query, state: { ...query.state, status: "success" as const, error: null } }
      : query,
  );
  return { ...client, clientState: { ...client.clientState, queries } };
}

const persisterOptions = {
  storage: browserStorage(),
  key: KEY,
  serialize: (client: PersistedClient) => JSON.stringify(asLastLoaded(client)),
  // When the browser's storage is full, the oldest list is left out.
  retry: removeOldestQuery,
};
/** Saves as the cache changes, at most once a second. */
const persister = createAsyncStoragePersister(persisterOptions);
/**
 * Saves at once, when the app is hidden, closed or loses its connection: what was loaded in the
 * last second would otherwise be missing from the saved cache.
 */
const savesAtOnce = createAsyncStoragePersister({ ...persisterOptions, throttleTime: 0 });

/**
 * Restore the saved cache into `queryClient`, then keep saving it as it changes, until the
 * function it returns is called. Call before anything reads from the cache: the routes start
 * some requests as navigation starts.
 */
export async function startSavedCache(queryClient: QueryClient): Promise<() => void> {
  // Kept in memory as long as they're saved, or they'd be dropped from the saved cache once
  // unused for a few minutes.
  for (const key of SAVED) queryClient.setQueryDefaults([key], { gcTime: MAX_AGE_MS });
  try {
    const saved = await persister.restoreClient();
    const fresh = saved && Date.now() - saved.timestamp <= MAX_AGE_MS && saved.buster === version;
    if (fresh) {
      hydrate(queryClient, { ...saved.clientState, mutations: [] });
      // What's restored may be older than it says: it's saved at most once a second (and at
      // once when the app is hidden or closed, but a browser may not say so when it's killed),
      // so a change just before the app was closed can be missing. Each page asks for it again as
      // it opens, rather than taking it as fresh because it was loaded seconds ago.
      for (const { queryKey } of saved.clientState.queries)
        void queryClient.invalidateQueries({ queryKey, exact: true, refetchType: "none" });
    } else if (saved) await persister.removeClient();
  } catch {
    // Unreadable (e.g. written by a much older version): start afresh.
    await persister.removeClient();
  }
  const signedIn = () => Boolean(queryClient.getQueryData<object | null>(["me"]));
  const saved = (query: Query) => {
    const key = query.queryKey[0];
    if (query.state.data === undefined || !SAVED.has(key)) return false;
    return key === SHARED || signedIn();
  };
  const options: PersistedQueryClientSaveOptions = {
    queryClient,
    persister,
    buster: version,
    dehydrateOptions: {
      shouldDehydrateQuery: saved,
      shouldDehydrateMutation: () => false,
    },
  };
  const stopSaving = persistQueryClientSubscribe(options);
  const saveNow = () => {
    // If it fails (storage full even with the oldest list left out), the last save stays.
    persistQueryClientSave({ ...options, persister: savesAtOnce }).catch(() => undefined);
  };
  const onHidden = () => {
    if (document.visibilityState === "hidden") saveNow();
  };
  document.addEventListener("visibilitychange", onHidden);
  window.addEventListener("pagehide", saveNow);
  window.addEventListener("offline", saveNow);
  return () => {
    stopSaving();
    document.removeEventListener("visibilitychange", onHidden);
    window.removeEventListener("pagehide", saveNow);
    window.removeEventListener("offline", saveNow);
  };
}

/** Delete the saved cache, at sign-out. */
export async function deleteSavedCache(): Promise<void> {
  await persister.removeClient();
}
