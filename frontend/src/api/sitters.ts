/**
 * A plant sitter's link: the care due today and tomorrow, logging it, and taking it back.
 * Reached by the link's token alone, with no account (see sunfleck.sitters on the server).
 */
import { useMutation, useQuery } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type SitterPage = components["schemas"]["SitterPageOut"];
export type SitterTask = components["schemas"]["SitterTaskOut"];
export type SitterCare = components["schemas"]["SitterCareIn"];

/** What the sitter sees. It isn't refetched on its own: their taps change it, and they stay. */
export function useSitterPage(token: string) {
  return useQuery({
    queryKey: ["sit", token],
    queryFn: async () =>
      unwrap(await api.GET("/api/v1/sit/{token}", { params: { path: { token } } })),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useSitterLogCare(token: string) {
  return useMutation({
    mutationFn: async (care: SitterCare) =>
      unwrap(
        await api.POST("/api/v1/sit/{token}/care", { params: { path: { token } }, body: care }),
      ),
  });
}

export function useSitterUndo(token: string) {
  return useMutation({
    mutationFn: async (eventId: number) => {
      unwrap(
        await api.DELETE("/api/v1/sit/{token}/care/{event_id}", {
          params: { path: { token, event_id: eventId } },
        }),
      );
    },
  });
}
