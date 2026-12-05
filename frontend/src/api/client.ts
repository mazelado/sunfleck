import type { QueryClient, QueryExecuteOptions, QueryKey } from "@tanstack/react-query";
import createClient from "openapi-fetch";

import { getCsrfToken, needsCsrfToken } from "./csrf";
import { toApiError } from "./errors";
import type { paths } from "./schema";

/**
 * Typed client for the Sunfleck API. Request and response types are generated from the
 * backend's OpenAPI schema (`make api-types`), so they can't drift from the backend.
 */
export const api = createClient<paths>({
  baseUrl: window.location.origin,
  // Look up fetch on every request (instead of once at startup) so tests can mock it.
  fetch: (request) => globalThis.fetch(request),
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
