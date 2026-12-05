import type { PlantFilters, PlantSummary } from "../../api/plants";
import type { PlantFilterValues } from "./PlantFilters";

/**
 * The plant list shows this many plants at first, and as many more with each "Show more":
 * fewer than other lists (which load 48 at a time), as a slow phone takes about a second to draw
 * 48 cards. Lists that load every page (labels, moving plants) keep the larger pages.
 */
const LIST_PAGE_SIZE = 24;

/** Whether the address asks for only the plants that need a routine (Today links there). */
export const needsRoutineIn = (searchParams: URLSearchParams) =>
  searchParams.get("needs_routine") === "true";

/**
 * The plant list's filters as the API takes them. The route starts loading the list before the
 * page is drawn (see routes.tsx), so both must build them the same way to share one request.
 */
export function listFilters({
  q,
  locationId,
  status,
  needsRoutine,
}: PlantFilterValues & { q: string }): PlantFilters {
  return {
    q,
    locationId: locationId ? Number(locationId) : null,
    status,
    needsRoutine,
    pageSize: LIST_PAGE_SIZE,
  };
}

/** The filters the plant list opens with, from its address. */
export const openingFilters = (url: URL) =>
  listFilters({
    q: "",
    locationId: null,
    status: null,
    needsRoutine: needsRoutineIn(url.searchParams),
  });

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
