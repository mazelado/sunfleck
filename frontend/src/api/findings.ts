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

export type WorthALook = components["schemas"]["WorthALookList"];

/** The household's plants whose data suggests a change (for Gardeners and Admins). */
export function useWorthALook(enabled = true) {
  return useQuery({
    queryKey: ["household", "worth-a-look"],
    queryFn: async () => unwrap(await api.GET("/api/v1/household/worth-a-look")),
    enabled,
  });
}
