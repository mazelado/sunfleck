import {
  infiniteQueryOptions,
  keepPreviousData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api, EARLY_FRESHNESS_MS, unwrap } from "./client";
import { type PhotoUpload, uploadPhoto } from "./photoUpload";
import type { components } from "./schema";

export type Plant = components["schemas"]["PlantOut"];
export type PlantSummary = components["schemas"]["PlantSummaryOut"];
export type PlantInput = components["schemas"]["PlantIn"];
export type NewPlantInput = components["schemas"]["PlantCreateIn"];
export type PlantStatus = components["schemas"]["PlantStatus"];
export type ContainerMaterial = components["schemas"]["ContainerMaterial"];
export type SoilType = components["schemas"]["SoilType"];
export type Photo = components["schemas"]["PhotoOut"];
export type PropagationMethod = components["schemas"]["PropagationMethod"];
export type PropagateInput = components["schemas"]["PropagateIn"];

export const PLANT_STATUSES: PlantStatus[] = [
  "active",
  "dormant",
  "propagating",
  "gifted",
  "deceased",
];
export const PROPAGATION_METHODS: PropagationMethod[] = [
  "cutting",
  "division",
  "offset",
  "seed",
  "layering",
  "other",
];
export const CONTAINER_MATERIALS: ContainerMaterial[] = [
  "plastic",
  "terracotta",
  "glazed_ceramic",
  "fabric",
  "metal",
  "wood",
  "other",
  "in_ground",
];
export const SOIL_TYPES: SoilType[] = [
  "potting_mix",
  "aroid_mix",
  "cactus_mix",
  "orchid_bark",
  "sphagnum",
  "semi_hydro",
  "water",
  "garden_soil",
  "other",
];

const PLANTS = ["plants"] as const;
const PAGE_SIZE = 48;

export interface PlantFilters {
  q?: string;
  locationId?: number | null;
  status?: PlantStatus | null;
  /** Only plants that are looked after but have no care schedule. */
  needsRoutine?: boolean;
  /** Only plants with this care profile (its key), chosen or from their species. */
  careProfile?: string;
  /** How many plants to load at a time (by default 48). */
  pageSize?: number;
}

function useInvalidatePlants() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: PLANTS });
}

function plantsQuery(filters: PlantFilters) {
  return infiniteQueryOptions({
    queryKey: [...PLANTS, "list", filters],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET("/api/v1/plants", {
          params: {
            query: {
              limit: filters.pageSize ?? PAGE_SIZE,
              offset: pageParam,
              q: filters.q || undefined,
              location_id: filters.locationId ?? undefined,
              status: filters.status ?? undefined,
              needs_routine: filters.needsRoutine || undefined,
              care_profile: filters.careProfile || undefined,
            },
          },
        }),
      ),
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((total, page) => total + page.items.length, 0);
      return loaded < lastPage.count ? loaded : undefined;
    },
    staleTime: EARLY_FRESHNESS_MS,
  });
}

/** The household's plants, a page at a time ("Show more" loads the next page). */
export function usePlants(filters: PlantFilters = {}) {
  return useInfiniteQuery({
    ...plantsQuery(filters),
    // While a new search loads, keep showing the previous results instead of a spinner.
    placeholderData: keepPreviousData,
  });
}

/**
 * Start loading the first page of plants with these filters, unless it's already loaded: called
 * as navigation to the plant list starts, so it doesn't wait for the checks before the page.
 * Resolves to the page's plants (none if the request failed).
 */
export async function startPlants(queryClient: QueryClient, filters: PlantFilters) {
  // If it fails, usePlants asks again and shows the error.
  const data = await queryClient
    .infiniteQuery({ ...plantsQuery(filters), staleTime: "static" })
    .catch(() => null);
  return data?.pages[0]?.items ?? [];
}

/** One plant; `null` loads nothing (for forms that add a new plant). */
export function usePlant(plantId: number | null) {
  return useQuery({
    queryKey: [...PLANTS, plantId],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}", {
          params: { path: { plant_id: plantId ?? 0 } },
        }),
      ),
    enabled: plantId !== null,
  });
}

export function useCreatePlant() {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async (body: NewPlantInput) => unwrap(await api.POST("/api/v1/plants", { body })),
    onSuccess: invalidate,
  });
}

export function useUpdatePlant(plantId: number) {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async (body: PlantInput) =>
      unwrap(
        await api.PUT("/api/v1/plants/{plant_id}", {
          params: { path: { plant_id: plantId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

/** Move plants into a location. Their schedules change with it, so everything about plants is
 * refreshed (Today included). */
/** Add plants grown from this one (cuttings, divisions, ...). */
export function usePropagate(plantId: number) {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async (body: PropagateInput) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/propagate", {
          params: { path: { plant_id: plantId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useMovePlants() {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async (body: { location_id: number; plant_ids: number[] }) =>
      unwrap(await api.POST("/api/v1/plants/move", { body })),
    onSuccess: invalidate,
  });
}

export function useDeletePlant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (plantId: number) => {
      unwrap(
        await api.DELETE("/api/v1/plants/{plant_id}", { params: { path: { plant_id: plantId } } }),
      );
    },
    onSuccess: (_data, plantId) => {
      // Don't refetch the plant that was just deleted; only the lists.
      queryClient.removeQueries({ queryKey: [...PLANTS, plantId] });
      return queryClient.invalidateQueries({ queryKey: [...PLANTS, "list"] });
    },
  });
}

export type PlantLightReport = components["schemas"]["PlantLightReportOut"];

/** Is the plant's spot bright enough? Its light by season; null when it isn't known. */
export function usePlantLight(plantId: number) {
  return useQuery({
    queryKey: [...PLANTS, plantId, "light"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/light", {
          params: { path: { plant_id: plantId } },
        }),
      ),
  });
}

/** The plant's photos, newest first, a page at a time. */
export function usePhotos(plantId: number) {
  return useInfiniteQuery({
    queryKey: [...PLANTS, plantId, "photos"],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/photos", {
          params: { path: { plant_id: plantId }, query: { limit: PAGE_SIZE, offset: pageParam } },
        }),
      ),
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((total, page) => total + page.items.length, 0);
      return loaded < lastPage.count ? loaded : undefined;
    },
  });
}

// The most photos the API sends at once.
const MOST_PHOTOS = 100;

/** All of the plant's photos, oldest first, for the time-lapse; only fetched when `enabled`. */
export function useAllPhotos(plantId: number, enabled: boolean) {
  return useQuery({
    queryKey: [...PLANTS, plantId, "photos", "all"],
    enabled,
    queryFn: async () => {
      const photos: Photo[] = [];
      for (;;) {
        const page = unwrap(
          await api.GET("/api/v1/plants/{plant_id}/photos", {
            params: {
              path: { plant_id: plantId },
              query: { limit: MOST_PHOTOS, offset: photos.length },
            },
          }),
        );
        photos.push(...page.items);
        if (page.items.length === 0 || photos.length >= page.count) {
          return photos.reverse();
        }
      }
    },
  });
}

export function useUploadPhoto(plantId: number) {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: (upload: PhotoUpload) => uploadPhoto(plantId, upload),
    onSuccess: invalidate,
  });
}

export function useUpdatePhoto() {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async ({ photoId, caption }: { photoId: number; caption: string }) =>
      unwrap(
        await api.PUT("/api/v1/photos/{photo_id}", {
          params: { path: { photo_id: photoId } },
          body: { caption },
        }),
      ),
    onSuccess: invalidate,
  });
}

export type PhotoCrop = components["schemas"]["PhotoCropAreaIn"];

/** Choose the part of a photo its thumbnail and the plant's cover show (null: all of it). */
export function useCropPhoto() {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async ({ photoId, crop }: { photoId: number; crop: PhotoCrop | null }) =>
      unwrap(
        await api.PUT("/api/v1/photos/{photo_id}/crop", {
          params: { path: { photo_id: photoId } },
          body: { crop },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeletePhoto() {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async (photoId: number) => {
      unwrap(
        await api.DELETE("/api/v1/photos/{photo_id}", { params: { path: { photo_id: photoId } } }),
      );
    },
    onSuccess: invalidate,
  });
}

/** Close the plant's tips for its first weeks for good. */
export function useCloseFirstWeeks(plantId: number) {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async () =>
      unwrap(
        await api.DELETE("/api/v1/plants/{plant_id}/first-weeks", {
          params: { path: { plant_id: plantId } },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useSetCoverPhoto(plantId: number) {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async (photoId: number) =>
      unwrap(
        await api.PUT("/api/v1/plants/{plant_id}/cover", {
          params: { path: { plant_id: plantId } },
          body: { photo_id: photoId },
        }),
      ),
    onSuccess: invalidate,
  });
}
