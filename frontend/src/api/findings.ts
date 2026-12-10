import { useQuery } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type Finding = components["schemas"]["FindingOut"];
export type Findings = components["schemas"]["FindingsOut"];

/** What a plant's data shows, most important first (for Gardeners and Admins). */
export function useFindings(plantId: number, enabled = true) {
  return useQuery({
    queryKey: ["plants", plantId, "findings"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/findings", {
          params: { path: { plant_id: plantId } },
        }),
      ),
    enabled,
  });
}
