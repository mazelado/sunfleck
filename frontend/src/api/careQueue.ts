import {
  type Mutation,
  MutationObserver,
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
 * TanStack Query does the sending: care is logged with mutations that pause, rather than fail,
 * while it says the app is offline, and `onlineManager` follows whether Sunfleck answers (see
 * reachable.ts), so they're sent when it answers again. Kept care is also written down for the
 * person who logged it (keptCare.ts), so it's still there, and sent, after the app was closed;
 * for that, how to send it is set on the query client by key (`startCareQueue`), not only in the
 * hooks.
 */
export const CARE = "care-log";
const FOR_ONE = [CARE, "one"] as const;
const FOR_SEVERAL = [CARE, "several"] as const;

/** Care for one plant, as sent; with the plant's name, to show if it's never sent. */
export interface ForOne {
  plantId: number;
  plantNames: string[];
  care: Logged<CareEventInput>;
}

/** The same care for several plants, as sent; with their names, as for one. */
export interface ForSeveral {
  plantNames: string[];
  care: Logged<BulkCareInput>;
}

export type CareToSend = ForOne | ForSeveral;

const isUnreachable = (error: Error) => error instanceof ApiError && error.code === "unreachable";

/** Told what was logged as soon as the server answers, by the care as sent (see `sentOrKept`). */
const answered = new WeakMap<CareToSend, (result: unknown) => void>();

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
    onSuccess: (result: unknown, care: CareToSend) => {
      answered.get(care)?.(result);
    },
    // It counts as being sent until this is done, so what's logged isn't offered again meanwhile.
    // Care changes plants (when they were last watered) and what's due; refused, the plants
    // may have changed (e.g. one was deleted).
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["plants"] }),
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

/** Send care again: kept from before the app was closed, or not sent and tried again. */
export function sendCare(queryClient: QueryClient, care: CareToSend) {
  const mutationKey = "plantId" in care ? FOR_ONE : FOR_SEVERAL;
  // Its options come from the query client (startCareQueue); what's done with the answer is
  // what keptCare.ts sees in the mutation cache.
  void new MutationObserver<unknown, Error, CareToSend>(queryClient, { mutationKey })
    .mutate(care)
    .catch(() => undefined);
}

/** Care kept to send later: `kept` is its id, to take it back with (keptCare.ts). */
export interface KeptForLater {
  kept: string;
}

/**
 * Send the care, and resolve with what was logged once it's sent, without waiting for the lists it
 * changes to load again; or with its id as soon as it's
 * kept to send later (Sunfleck can't be reached), rather than waiting for that.
 */
function sentOrKept<Result, Variables extends CareToSend>(
  queryClient: QueryClient,
  send: (variables: Variables) => Promise<Result>,
  variables: Variables,
): Promise<Result | KeptForLater> {
  return new Promise((resolve, reject) => {
    const unsubscribe = queryClient.getMutationCache().subscribe(({ mutation }) => {
      if (mutation?.state.variables === variables && mutation.state.isPaused) {
        unsubscribe();
        resolve({ kept: variables.care.id });
      }
    });
    answered.set(variables, (result) => {
      unsubscribe();
      resolve(result as Result);
    });
    send(variables).catch((error: unknown) => {
      unsubscribe();
      reject(error instanceof Error ? error : new Error(String(error)));
    });
  });
}

/**
 * Log care for a plant (`plantName`: its name, shown if the care is never sent): `log(body)` resolves with the care logged, or its id
 * when it's kept to send later.
 */
export function useLogCare(plantId: number, plantName?: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation(forOne(queryClient));
  // Its name, if not given: from the plant's page, when it was opened.
  const name = () =>
    plantName ??
    queryClient.getQueryData<{ nickname?: string }>(["plants", plantId])?.nickname ??
    "";
  return {
    ...mutation,
    log: (body: CareEventInput) =>
      sentOrKept(queryClient, mutation.mutateAsync, {
        plantId,
        plantNames: [name()],
        care: logged(body),
      }),
  };
}

/**
 * Log the same care for several plants at once, e.g. watering a whole room: `log(body)` resolves
 * with the care logged, or its id when it's kept to send later.
 */
export function useLogCareForPlants() {
  const queryClient = useQueryClient();
  const mutation = useMutation(forSeveral(queryClient));
  return {
    ...mutation,
    /** `plantNames`: the plants' names, in the order of `body.plant_ids`. */
    log: (body: BulkCareInput, plantNames: string[]) =>
      sentOrKept(queryClient, mutation.mutateAsync, { plantNames, care: logged(body) }),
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
  const variables = mutation.state.variables as CareToSend;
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
