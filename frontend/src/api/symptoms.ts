import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type SymptomGuide = components["schemas"]["SymptomGuideOut"];
export type SymptomRanking = components["schemas"]["SymptomRankingOut"];
export type SymptomCause = components["schemas"]["SymptomCauseOut"];
export type Signal = components["schemas"]["SignalOut"];

/** The symptom guide for a plant: its symptoms, and the causes of one, ranked by its data. */
export function useSymptomGuide(plantId: number, symptom: string | null) {
  return useQuery({
    queryKey: ["plants", plantId, "symptoms", symptom],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/symptoms", {
          params: { path: { plant_id: plantId }, query: { symptom } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}
