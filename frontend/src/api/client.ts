import type {
  DefaultOptions,
  QueryClient,
  QueryExecuteOptions,
  QueryKey,
} from "@tanstack/react-query";
import createClient from "openapi-fetch";

import { getCsrfToken, needsCsrfToken } from "./csrf";
import { ApiError, toApiError } from "./errors";
import { noteReachable } from "./reachable";
import type { paths } from "./schema";

/**
 * Typed client for the Sunfleck API. Request and response types are generated from the
 * backend's OpenAPI schema (`make api-types`), so they can't drift from the backend.
 */
/**
 * The browser's fetch, for every request to Sunfleck, except that a request that gets no answer
 * at all (the phone has no network, or the server is down) fails with an ApiError whose code is
 * "unreachable", which the app can explain, rather than the browser's own TypeError ("Failed to
 * fetch", "Load failed"), which it shows as "Something went wrong". So does a gateway error from
 * a reverse proxy in front of Sunfleck, which is what answers while Sunfleck restarts. A request
 * that was cancelled (a query that's no longer needed) fails as before. Either way, it notes whether Sunfleck
 * answered (`useReachable`). Looks up fetch on every request, so tests can mock it.
 */
export async function fetchSunfleck(input: RequestInfo | URL, init?: RequestInit) {
  let response: Response;
  try {
    response = await globalThis.fetch(input, init);
  } catch (error) {
    const signal = init?.signal ?? (input instanceof Request ? input.signal : null);
    if (signal?.aborted) throw error;
    noteReachable(false);
    throw new ApiError(0, "unreachable", "Sunfleck can't be reached.");
  }
  if (fromGateway(response)) {
    noteReachable(false);
    throw new ApiError(0, "unreachable", "Sunfleck can't be reached.");
  }
  noteReachable(true);
  return response;
}

/** Statuses a reverse proxy (e.g. Caddy) answers with when Sunfleck itself doesn't. */
const GATEWAY_ERRORS = new Set([502, 503, 504]);

/**
 * An answer from a reverse proxy in front of Sunfleck, not from Sunfleck: a gateway error that
 * isn't JSON. Sunfleck's own 502s (an AI service failed) and 503s (the health check) are JSON.
 * While Sunfleck restarts, the proxy answers these, and Sunfleck can't be reached as much as
 * when nothing answers.
 */
function fromGateway(response: Response): boolean {
  if (!GATEWAY_ERRORS.has(response.status)) return false;
  return !(response.headers.get("Content-Type") ?? "").includes("json");
}

export const api = createClient<paths>({
  baseUrl: window.location.origin,
  fetch: (request) => fetchSunfleck(request),
});

api.use({
  onRequest({ request }) {
    if (needsCsrfToken(request.method)) {
      request.headers.set("X-CSRFToken", getCsrfToken());
    }
    return request;
  },
});

/**
 * How long data fetched as navigation starts (before the page is drawn) counts as fresh, so the
 * page that opens a moment later uses it instead of asking again. Changes still refetch at once:
 * they invalidate what they touch.
 */
export const EARLY_FRESHNESS_MS = 10_000;

/** The server understood, and the answer is no; asking again gives the same one. */
function isRefusal(error: Error): boolean {
  return (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  );
}

/**
 * Requests are sent whatever TanStack Query thinks of the network, and fail when Sunfleck can't
 * be reached, so a page says so ("unreachable") rather than waiting without a word. The app
 * itself decides what "offline" is (reachable.ts); only care waits for it (careQueue.ts).
 */
export const queryClientDefaults = {
  queries: {
    networkMode: "always",
    // What isn't there, or isn't allowed, won't be a second later: say so at once. Anything
    // else, up to 3 times.
    retry: (failures: number, error: Error) => failures < 3 && !isRefusal(error),
  },
  mutations: { networkMode: "always" },
} satisfies DefaultOptions;

/**
 * Start a query as navigation starts, unless its data is already cached; nothing waits for it.
 * If it fails, the page's own hook asks again and shows the error.
 */
export function startQuery<TData, TKey extends QueryKey>(
  queryClient: QueryClient,
  options: QueryExecuteOptions<TData, Error, TData, TData, TKey>,
) {
  queryClient.query({ ...options, staleTime: "static" }).catch(() => undefined);
}

/** Return the data of a successful API call, or throw an ApiError. */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined || !result.response.ok) {
    throw toApiError(result.response.status, result.error);
  }
  return result.data as T;
}
