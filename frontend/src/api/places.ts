import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, EARLY_FRESHNESS_MS, unwrap } from "./client";
import type { components } from "./schema";

export type RoomInput = components["schemas"]["RoomIn"];
export type Site = components["schemas"]["SiteOut"];
export type SiteInput = components["schemas"]["SiteIn"];
export type Location = components["schemas"]["LocationOut"];
export type LocationInput = components["schemas"]["LocationIn"];
type NewLocation = components["schemas"]["LocationCreateIn"];
export type LightSource = components["schemas"]["LightSourceOut"];
export type LightSourceInput = components["schemas"]["LightSourceIn"];
export type Direction = components["schemas"]["Direction"];
export type Humidity = components["schemas"]["Humidity"];
export type Exposure = components["schemas"]["Exposure"];
export type BedType = components["schemas"]["BedType"];

const SITES = ["sites"] as const;

// Sites come with their locations and light sources, so after any change the simplest
// correct thing is to refresh the site list.
function useInvalidateSites() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: SITES });
}

export const sitesQuery = queryOptions({
  queryKey: SITES,
  queryFn: async () => unwrap(await api.GET("/api/v1/sites")),
  staleTime: EARLY_FRESHNESS_MS,
});

export function useSites() {
  return useQuery(sitesQuery);
}

/** One site, taken from the site list (which every places page already needs). */
export function useSite(siteId: number) {
  const sites = useSites();
  return { ...sites, data: sites.data?.find((site) => site.id === siteId) };
}

/** One location and the site it belongs to. */
export function useLocation(siteId: number, locationId: number) {
  const site = useSite(siteId);
  return {
    ...site,
    site: site.data,
    data: site.data?.locations.find((location) => location.id === locationId),
  };
}

/** Indoors: today's humidity estimated from the weather, in %, or null without one. */
export function useHumidityEstimate(location: Location | undefined) {
  const indoor = location?.kind === "indoor";
  const id = location?.id ?? 0;
  return useQuery({
    queryKey: [...SITES, "location", id],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/locations/{location_id}", { params: { path: { location_id: id } } }),
      ).humidity_estimate ?? null,
    enabled: indoor,
  });
}

export type SourceLight = components["schemas"]["SourceLightOut"];

/** The light each window (at a typical distance) and grow light gives, by season. */
export function useLocationLight(locationId: number, enabled: boolean) {
  return useQuery({
    queryKey: [...SITES, "light", locationId],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/locations/{location_id}/light", {
          params: { path: { location_id: locationId } },
        }),
      ),
    enabled,
  });
}

export function useCreateSite() {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async (body: SiteInput) => unwrap(await api.POST("/api/v1/sites", { body })),
    onSuccess: invalidate,
  });
}

export function useUpdateSite(siteId: number) {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async (body: SiteInput) =>
      unwrap(
        await api.PUT("/api/v1/sites/{site_id}", { params: { path: { site_id: siteId } }, body }),
      ),
    onSuccess: invalidate,
  });
}

/** Enter a site's frost dates ("MM-DD"); leaving both out goes back to an estimate. */
export function useSetFrostDates(siteId: number) {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async (body: { last_frost: string | null; first_frost: string | null }) =>
      unwrap(
        await api.PUT("/api/v1/sites/{site_id}/frost-dates", {
          params: { path: { site_id: siteId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteSite() {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async (siteId: number) => {
      unwrap(
        await api.DELETE("/api/v1/sites/{site_id}", { params: { path: { site_id: siteId } } }),
      );
    },
    onSuccess: invalidate,
  });
}

export function useCreateLocation(siteId: number) {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async (body: NewLocation) =>
      unwrap(
        await api.POST("/api/v1/sites/{site_id}/locations", {
          params: { path: { site_id: siteId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

/** Add a location to a site chosen when it's added (`useCreateLocation` is for a known site). */
export function useAddLocation() {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async ({ siteId, body }: { siteId: number; body: LocationInput }) =>
      unwrap(
        await api.POST("/api/v1/sites/{site_id}/locations", {
          params: { path: { site_id: siteId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

/** Add several rooms or spots at once, each with its window: all of them, or none. */
export function useAddRooms(siteId: number) {
  const queryClient = useQueryClient();
  const invalidateSites = useInvalidateSites();
  const invalidate = async () => {
    await invalidateSites();
    // New rooms are new spots to compare.
    await queryClient.invalidateQueries({ predicate: (query) => query.queryKey.includes("spots") });
  };
  return useMutation({
    mutationFn: async (rooms: RoomInput[]) =>
      unwrap(
        await api.POST("/api/v1/sites/{site_id}/locations/several", {
          params: { path: { site_id: siteId } },
          body: { rooms },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useUpdateLocation(locationId: number) {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async (body: LocationInput) =>
      unwrap(
        await api.PUT("/api/v1/locations/{location_id}", {
          params: { path: { location_id: locationId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteLocation() {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async (locationId: number) => {
      unwrap(
        await api.DELETE("/api/v1/locations/{location_id}", {
          params: { path: { location_id: locationId } },
        }),
      );
    },
    onSuccess: invalidate,
  });
}

export function useSaveLightSource(locationId: number) {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async ({ id, body }: { id?: number; body: LightSourceInput }) =>
      id === undefined
        ? unwrap(
            await api.POST("/api/v1/locations/{location_id}/light-sources", {
              params: { path: { location_id: locationId } },
              body,
            }),
          )
        : unwrap(
            await api.PUT("/api/v1/light-sources/{light_id}", {
              params: { path: { light_id: id } },
              body,
            }),
          ),
    onSuccess: invalidate,
  });
}

export function useDeleteLightSource() {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async (lightId: number) => {
      unwrap(
        await api.DELETE("/api/v1/light-sources/{light_id}", {
          params: { path: { light_id: lightId } },
        }),
      );
    },
    onSuccess: invalidate,
  });
}

/** Add a room or spot to a site, with its window when it has a `direction`. */
export function useAddRoom(siteId: number) {
  const invalidate = useInvalidateSites();
  return useMutation({
    // In one request, so either both are added or neither: trying again never adds it twice.
    mutationFn: async (room: RoomInput) => {
      const [location] = unwrap(
        await api.POST("/api/v1/sites/{site_id}/locations/several", {
          params: { path: { site_id: siteId } },
          body: { rooms: [room] },
        }),
      );
      if (!location) throw new Error("The room added wasn't in the answer.");
      return { location, light: location.light_sources[0] ?? null };
    },
    onSuccess: invalidate,
  });
}

/** Change a room and its window: moved, added, or taken away (without a `direction`). */
export function useChangeRoom() {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: async ({
      room: { location, light },
      wanted: { name, kind, direction },
    }: {
      room: { location: Location; light: LightSource | null };
      wanted: RoomInput;
    }) => {
      // First, since a spot outdoors can't have a window.
      if (light && !direction) {
        const removed = await api.DELETE("/api/v1/light-sources/{light_id}", {
          params: { path: { light_id: light.id } },
        });
        // Gone already, when an earlier try stopped after this.
        if (removed.response.status !== 404) unwrap(removed);
      }
      const changed = unwrap(
        await api.PUT("/api/v1/locations/{location_id}", {
          params: { path: { location_id: location.id } },
          // It has only these yet: it was made a moment ago.
          body: { name, kind },
        }),
      );
      if (!direction) return { location: changed, light: null };
      const body: LightSourceInput = {
        kind: "window",
        name: light?.name ?? "",
        direction,
        enabled: true,
        ppfd_distance_cm: light?.ppfd_distance_cm ?? 30,
      };
      const saved = unwrap(
        light
          ? await api.PUT("/api/v1/light-sources/{light_id}", {
              params: { path: { light_id: light.id } },
              body,
            })
          : await api.POST("/api/v1/locations/{location_id}/light-sources", {
              params: { path: { location_id: location.id } },
              body,
            }),
      );
      return { location: { ...changed, light_sources: [saved] }, light: saved };
    },
    onSuccess: invalidate,
  });
}

export type Spots = components["schemas"]["SpotsOut"];
export type Spot = components["schemas"]["SpotOut"];

/** "Would it do better somewhere else?": spots that suit the plant, best first. */
export function usePlantSpots(plantId: number, enabled: boolean) {
  return useQuery({
    queryKey: ["plants", plantId, "spots"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/spots", {
          params: { path: { plant_id: plantId } },
        }),
      ),
    enabled,
  });
}

/** "Where it would do well": spots that suit a wish, before buying it. */
export function useWishSpots(wishId: number, enabled: boolean) {
  return useQuery({
    queryKey: ["wishlist", wishId, "spots"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/wishlist/{wish_id}/spots", {
          params: { path: { wish_id: wishId } },
        }),
      ),
    enabled,
  });
}
