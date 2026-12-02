import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type LookBack = components["schemas"]["LookBackOut"];
export type LossCause = components["schemas"]["LossCause"];

/** The facts from a plant's history, once it died. */
export function useLookBack(plantId: number) {
  return useQuery({
    queryKey: ["plants", plantId, "looking-back"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/looking-back", {
          params: { path: { plant_id: plantId } },
        }),
      ),
  });
}

/** Note what the household thinks happened to a plant that died, or clear it (null). */
export function useSetLossCause(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (cause: LossCause | null) =>
      unwrap(
        await api.PUT("/api/v1/plants/{plant_id}/loss-cause", {
          params: { path: { plant_id: plantId } },
          body: { cause },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["plants"] }),
  });
}
