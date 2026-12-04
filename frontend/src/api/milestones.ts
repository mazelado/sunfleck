import { useQuery } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type Milestone = components["schemas"]["MilestoneOut"];

/** The milestones a plant has reached, newest first. */
export function usePlantMilestones(plantId: number) {
  return useQuery({
    queryKey: ["plants", plantId, "milestones"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/milestones", {
          params: { path: { plant_id: plantId } },
        }),
      ),
  });
}
