import { queryOptions, useQuery } from "@tanstack/react-query";

import { api, EARLY_FRESHNESS_MS, unwrap } from "./client";
import type { components } from "./schema";

export type Milestone = components["schemas"]["MilestoneOut"];

/** The milestones a plant has reached, newest first. */
export function usePlantMilestones(plantId: number, enabled = true) {
  return useQuery({
    queryKey: ["plants", plantId, "milestones"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/milestones", {
          params: { path: { plant_id: plantId } },
        }),
      ),
    enabled,
  });
}

/** The household's milestones reached in the last `days` days, newest first. */
/** Milestones stay on Today for a week. */
export const NOTE_DAYS = 7;

export function milestonesQuery(days: number) {
  return queryOptions({
    queryKey: ["milestones", days],
    queryFn: async () =>
      unwrap(await api.GET("/api/v1/milestones", { params: { query: { days } } })),
    staleTime: EARLY_FRESHNESS_MS,
  });
}

export function useMilestones(days: number, enabled = true) {
  return useQuery({ ...milestonesQuery(days), enabled });
}
