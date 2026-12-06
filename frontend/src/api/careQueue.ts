import {
  type Mutation,
  type MutationOptions,
  type QueryClient,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";

import { api, unwrap } from "./client";
import { ApiError } from "./errors";
import { asSent, type Logged, logged } from "./loggedCare";
import type { components } from "./schema";

type CareEvent = components["schemas"]["CareEventOut"];
type CareEventInput = components["schemas"]["CareEventIn"];
type BulkCareInput = components["schemas"]["BulkCareIn"];

/**
 * Care logged while Sunfleck can't be reached is kept, and sent when it can be: one at a time,
 * in the order it was logged, each with its id, so sending it again never logs it twice.
 *
 * TanStack Query does the keeping: care is logged with mutations that pause, rather than fail,
 * while it says the app is offline, and `onlineManager` follows whether Sunfleck answers (see
 * reachable.ts), so they're sent when it answers again. Kept care is saved with the rest of the
 * cache (savedCache.ts), so it's still there, and sent, after the app was closed. For that, how
 * to send it is set on the query client by key (`startCareQueue`), not only in the hooks.
 */
const CARE = "care-log";
const FOR_ONE = [CARE, "one"] as const;
const FOR_SEVERAL = [CARE, "several"] as const;

interface ForOne {
  plantId: number;
  care: Logged<CareEventInput>;
}

interface ForSeveral {
  care: Logged<BulkCareInput>;
}

const isUnreachable = (error: Error) => error instanceof ApiError && error.code === "unreachable";

/** How all care is sent, whatever logged it. */
function queued(queryClient: QueryClient) {
  return {
    // Paused while Sunfleck can't be reached (the default for mutations here is "always").
    networkMode: "online",
    // Sunfleck didn't answer: try again once it does (the retry waits until then).
    retry: (_failures: number, error: Error) => isUnreachable(error),
    retryDelay: 0,
    // One at a time, in the order it was logged.
    scope: { id: CARE },
    // Care changes plants (when they were last watered) and what's due.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["plants"] }),
  } satisfies MutationOptions<unknown, Error, never>;
}

function forOne(queryClient: QueryClient): MutationOptions<CareEvent, Error, ForOne> {
  return {
    ...queued(queryClient),
    mutationKey: FOR_ONE,
    mutationFn: async ({ plantId, care }) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/care-events", {
          params: { path: { plant_id: plantId } },
          body: asSent(care),
        }),
      ),
  };
}

function forSeveral(queryClient: QueryClient): MutationOptions<CareEvent[], Error, ForSeveral> {
  return {
    ...queued(queryClient),
    mutationKey: FOR_SEVERAL,
    mutationFn: async ({ care }) =>
      unwrap(await api.POST("/api/v1/care-events/bulk", { body: asSent(care) })),
  };
}

/** So that care kept from before the app was closed can be sent: call before restoring it. */
export function startCareQueue(queryClient: QueryClient) {
  queryClient.setMutationDefaults(FOR_ONE, forOne(queryClient));
  queryClient.setMutationDefaults(FOR_SEVERAL, forSeveral(queryClient));
}

/**
 * At sign-out: care not sent yet is dropped, so it's never sent as whoever signs in next.
 * (Asking first, and keeping it for that person, is for later.)
 */
export function dropCareInQueue(queryClient: QueryClient) {
  const cache = queryClient.getMutationCache();
  for (const mutation of cache.findAll({ mutationKey: [CARE] })) cache.remove(mutation);
}

/** Whether a mutation is care that's kept to send later, to save with the cache. */
export function isKeptCare(mutation: Mutation): boolean {
  return mutation.options.mutationKey?.[0] === CARE && mutation.state.isPaused;
}

/**
 * Send the care, and resolve with what was logged once it's sent; or with null as soon as it's
 * kept to send later (Sunfleck can't be reached), rather than waiting for that.
 */
function sentOrKept<Result, Variables>(
  queryClient: QueryClient,
  send: (variables: Variables) => Promise<Result>,
  variables: Variables,
): Promise<Result | null> {
  return new Promise((resolve, reject) => {
    const unsubscribe = queryClient.getMutationCache().subscribe(({ mutation }) => {
      if (mutation?.state.variables === variables && mutation.state.isPaused) {
        unsubscribe();
        resolve(null);
      }
    });
    send(variables).then(
      (result) => {
        unsubscribe();
        resolve(result);
      },
      (error: unknown) => {
        unsubscribe();
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

/**
 * Log care for a plant: `log(body)` resolves with the care logged, or null when it's kept to
 * send later.
 */
export function useLogCare(plantId: number) {
  const queryClient = useQueryClient();
  const mutation = useMutation(forOne(queryClient));
  return {
    ...mutation,
    log: (body: CareEventInput) =>
      sentOrKept(queryClient, mutation.mutateAsync, { plantId, care: logged(body) }),
  };
}

/**
 * Log the same care for several plants at once, e.g. watering a whole room: `log(body)` resolves
 * with the care logged, or null when it's kept to send later.
 */
export function useLogCareForPlants() {
  const queryClient = useQueryClient();
  const mutation = useMutation(forSeveral(queryClient));
  return {
    ...mutation,
    log: (body: BulkCareInput) =>
      sentOrKept(queryClient, mutation.mutateAsync, { care: logged(body) }),
  };
}

/** Care that hasn't been sent yet: which plants, which care, and whether it's kept for later
 * (rather than being sent now). */
export interface CareInQueue {
  plantIds: number[];
  careTypeId: number;
  loggedAt: number;
  kept: boolean;
}

function inQueue(mutation: Mutation): CareInQueue {
  const variables = mutation.state.variables as ForOne | ForSeveral;
  const { body, at } = variables.care;
  return {
    plantIds: "plantId" in variables ? [variables.plantId] : (body as BulkCareInput).plant_ids,
    careTypeId: body.care_type_id,
    loggedAt: at,
    kept: mutation.state.isPaused,
  };
}

/** Care logged and not sent yet, oldest first. */
export function useCareInQueue(): CareInQueue[] {
  return useMutationState({
    filters: { mutationKey: [CARE], status: "pending" },
    select: inQueue,
  });
}
