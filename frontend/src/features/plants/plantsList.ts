import type { PlantFilters } from "../../api/plants";
import type { PlantFilterValues } from "./PlantFilters";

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
  return { q, locationId: locationId ? Number(locationId) : null, status, needsRoutine };
}

/** The filters the plant list opens with, from its address. */
export const openingFilters = (url: URL) =>
  listFilters({
    q: "",
    locationId: null,
    status: null,
    needsRoutine: needsRoutineIn(url.searchParams),
  });
