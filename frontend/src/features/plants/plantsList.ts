import { PLANT_STATUSES, type PlantFilters, type PlantSummary } from "../../api/plants";
import type { PlantFilterValues } from "./PlantFilters";

/**
 * The plant list shows this many plants at first, and as many more with each "Show more":
 * fewer than other lists (which load 48 at a time), as a slow phone takes about a second to draw
 * 48 cards. Lists that load every page (labels, moving plants) keep the larger pages.
 */
const LIST_PAGE_SIZE = 24;

/** The plant list's search and filters, as its address keeps them. */
export type ListFilterValues = PlantFilterValues & { q: string };

/**
 * The search and filters in the plant list's address, so that Back (or a link, as Today's to
 * the plants that need a routine) opens the same list. Anything unknown in it is ignored.
 */
export function filtersIn(params: URLSearchParams): ListFilterValues {
  const location = params.get("location");
  const status = params.get("status");
  return {
    q: params.get("q")?.trim() ?? "",
    locationId: location && /^\d+$/.test(location) ? location : null,
    status: PLANT_STATUSES.find((known) => known === status) ?? null,
    needsRoutine: params.get("needs_routine") === "true",
  };
}

/** The address's query with these filters changed (and the empty ones left out). */
export function withFilters(params: URLSearchParams, changed: Partial<ListFilterValues>) {
  const next = new URLSearchParams(params);
  const put = (name: string, value: string | null | undefined) => {
    if (value) next.set(name, value);
    else next.delete(name);
  };
  if ("q" in changed) put("q", changed.q?.trim());
  if ("locationId" in changed) put("location", changed.locationId);
  if ("status" in changed) put("status", changed.status);
  if ("needsRoutine" in changed) put("needs_routine", changed.needsRoutine ? "true" : null);
  return next;
}

/**
 * The plant list's filters as the API takes them. The route starts loading the list before the
 * page is drawn (see routes.tsx), so both must build them the same way to share one request.
 */
export function listFilters({
  q,
  locationId,
  status,
  needsRoutine,
}: ListFilterValues): PlantFilters {
  return {
    q,
    locationId: locationId ? Number(locationId) : null,
    status,
    needsRoutine,
    pageSize: LIST_PAGE_SIZE,
  };
}

/** The filters the plant list opens with, from its address. */
export const openingFilters = (url: URL) => listFilters(filtersIn(url.searchParams));

/**
 * The photos of the first cards, fetched as soon as the list arrives rather than once the page
 * has drawn it (which takes a slow phone about a second): on a phone, one of the first two is
 * usually the largest thing on screen. No more than two, so they don't compete with each other.
 */
export const leadingPhotos = (plants: PlantSummary[]) =>
  plants
    .slice(0, 2)
    .map((plant) => plant.cover_thumbnail_url)
    .filter((url): url is string => Boolean(url));
