import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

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

export type FindingResponseInput = components["schemas"]["FindingResponseIn"];

/** Note that a finding's suggestion was tried, or put it aside for a while. */
export function useRespondToFinding(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: FindingResponseInput) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/findings/respond", {
          params: { path: { plant_id: plantId } },
          body,
        }),
      ),
    onSuccess: async (findings) => {
      queryClient.setQueryData(["plants", plantId, "findings"], findings);
      await queryClient.invalidateQueries({ queryKey: ["household", "worth-a-look"] });
    },
  });
}

/** Undo putting a finding aside. */
export function useBringFindingBack(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: FindingResponseInput["code"]) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/findings/bring-back", {
          params: { path: { plant_id: plantId } },
          body: { code },
        }),
      ),
    onSuccess: async (findings) => {
      queryClient.setQueryData(["plants", plantId, "findings"], findings);
      await queryClient.invalidateQueries({ queryKey: ["household", "worth-a-look"] });
    },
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
