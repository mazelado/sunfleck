import { useQuery } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type Away = components["schemas"]["AwayOut"];
export type AwayPlant = components["schemas"]["AwayPlantOut"];
export type AwayGroupName = AwayPlant["group"];

/** Going away: which plants will be fine for these days, and which need someone. */
export function useAway(firstDay: string, lastDay: string, enabled: boolean) {
  return useQuery({
    queryKey: ["household", "away", firstDay, lastDay],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/household/away", {
          params: { query: { first_day: firstDay, last_day: lastDay } },
        }),
      ),
    enabled,
  });
}
