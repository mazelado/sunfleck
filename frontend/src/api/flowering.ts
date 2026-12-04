import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type Flowering = components["schemas"]["FloweringOut"];
export type FloweringInput = components["schemas"]["FloweringIn"];

/** What changes when a plant's flowering does: the list, and its milestones. */
function useInvalidate(plantId: number) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["plants", plantId, "flowerings"] }),
      queryClient.invalidateQueries({ queryKey: ["plants", plantId, "milestones"] }),
      queryClient.invalidateQueries({ queryKey: ["milestones"] }),
    ]);
}

/** The times a plant was in flower, the latest first. */
export function useFlowerings(plantId: number, enabled = true) {
  return useQuery({
    queryKey: ["plants", plantId, "flowerings"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/flowerings", {
          params: { path: { plant_id: plantId } },
        }),
      ),
    enabled,
  });
}

export function useStartFlowering(plantId: number) {
  const invalidate = useInvalidate(plantId);
  return useMutation({
    mutationFn: async (body: FloweringInput) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/flowerings", {
          params: { path: { plant_id: plantId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useUpdateFlowering(plantId: number) {
  const invalidate = useInvalidate(plantId);
  return useMutation({
    mutationFn: async ({ id, ...body }: FloweringInput & { id: number }) =>
      unwrap(
        await api.PUT("/api/v1/flowerings/{flowering_id}", {
          params: { path: { flowering_id: id } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

/** "Still in flower?" Yes: asked again in 12 weeks. */
export function useStillInFlower(plantId: number) {
  const invalidate = useInvalidate(plantId);
  return useMutation({
    mutationFn: async (floweringId: number) =>
      unwrap(
        await api.POST("/api/v1/flowerings/{flowering_id}/still-in-flower", {
          params: { path: { flowering_id: floweringId } },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteFlowering(plantId: number) {
  const invalidate = useInvalidate(plantId);
  return useMutation({
    mutationFn: async (floweringId: number) => {
      unwrap(
        await api.DELETE("/api/v1/flowerings/{flowering_id}", {
          params: { path: { flowering_id: floweringId } },
        }),
      );
    },
    onSuccess: invalidate,
  });
}
