/**
 * Plant sitters. For Admins: the household's sitter links, making one, ending one. For the
 * sitter, by the link's token alone, with no account: the care due today and tomorrow,
 * logging it, and taking it back (see sunfleck.sitters on the server).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type SitterPage = components["schemas"]["SitterPageOut"];
export type SitterTask = components["schemas"]["SitterTaskOut"];
export type SitterCare = components["schemas"]["SitterCareIn"];
export type SitterLink = components["schemas"]["SitterLinkOut"];
export type SitterLinkInput = components["schemas"]["SitterLinkIn"];

/** What the sitter sees. Asked for again when they come back to a tab left open, since it's
 * about today; what they've done stays on the page (see features/sitters/logged.ts). */
export function useSitterPage(token: string) {
  return useQuery({
    queryKey: ["sit", token],
    queryFn: async () =>
      unwrap(await api.GET("/api/v1/sit/{token}", { params: { path: { token } } })),
    retry: false,
    refetchOnWindowFocus: "always",
  });
}

export function useSitterLogCare(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (care: SitterCare) =>
      unwrap(
        await api.POST("/api/v1/sit/{token}/care", { params: { path: { token } }, body: care }),
      ),
    // A page asked for before this was logged would still list it as to do.
    onSuccess: () => queryClient.cancelQueries({ queryKey: ["sit", token] }),
  });
}

export function useSitterUndo(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (eventId: number) => {
      unwrap(
        await api.DELETE("/api/v1/sit/{token}/care/{event_id}", {
          params: { path: { token, event_id: eventId } },
        }),
      );
    },
    // It's to do again: the page may have been loaded since it was done, without it.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["sit", token] }),
  });
}

const LINKS = ["household", "sitter-links"] as const;

/** The household's plant sitter links (Admins only). */
export function useSitterLinks() {
  return useQuery({
    queryKey: LINKS,
    queryFn: async () => unwrap(await api.GET("/api/v1/household/sitter-links")),
  });
}

export function useCreateSitterLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: SitterLinkInput) =>
      unwrap(await api.POST("/api/v1/household/sitter-links", { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LINKS }),
  });
}

export function useEndSitterLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (linkId: number) => {
      unwrap(
        await api.DELETE("/api/v1/household/sitter-links/{link_id}", {
          params: { path: { link_id: linkId } },
        }),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LINKS }),
  });
}
