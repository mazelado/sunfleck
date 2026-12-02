import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type Fertilizer = components["schemas"]["FertilizerOut"];
export type FertilizerInput = components["schemas"]["FertilizerIn"];
export type FertilizerForm = Fertilizer["form"];

export const FERTILIZER_FORMS: FertilizerForm[] = ["liquid", "slow_release", "other"];

const FERTILIZERS = ["fertilizers"] as const;

export function useFertilizers() {
  return useQuery({
    queryKey: FERTILIZERS,
    // The whole list: it answers everything up to 500 unless asked for a page.
    queryFn: async () => unwrap(await api.GET("/api/v1/fertilizers")).items,
  });
}

function useInvalidateFertilizers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: FERTILIZERS });
}

export function useSaveFertilizer() {
  const invalidate = useInvalidateFertilizers();
  return useMutation({
    mutationFn: async ({ id, body }: { id?: number; body: FertilizerInput }) =>
      id === undefined
        ? unwrap(await api.POST("/api/v1/fertilizers", { body }))
        : unwrap(
            await api.PUT("/api/v1/fertilizers/{fertilizer_id}", {
              params: { path: { fertilizer_id: id } },
              body,
            }),
          ),
    onSuccess: invalidate,
  });
}

/** A new bottle of the same size was opened today. */
export function useNewBottle() {
  const invalidate = useInvalidateFertilizers();
  return useMutation({
    mutationFn: async (fertilizerId: number) =>
      unwrap(
        await api.POST("/api/v1/fertilizers/{fertilizer_id}/new-bottle", {
          params: { path: { fertilizer_id: fertilizerId } },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteFertilizer() {
  const invalidate = useInvalidateFertilizers();
  return useMutation({
    mutationFn: async (fertilizerId: number) => {
      unwrap(
        await api.DELETE("/api/v1/fertilizers/{fertilizer_id}", {
          params: { path: { fertilizer_id: fertilizerId } },
        }),
      );
    },
    onSuccess: invalidate,
  });
}

export type Strength = components["schemas"]["Strength"];

export const STRENGTHS: Strength[] = ["full", "half", "quarter"];

/** What the plant was fertilized with last time, to start from when logging it again. */
export function useLastFertilizing(plantId: number, enabled: boolean) {
  return useQuery({
    queryKey: ["plants", plantId, "last-fertilizing"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/last-fertilizing", {
          params: { path: { plant_id: plantId } },
        }),
      ),
    enabled,
  });
}
