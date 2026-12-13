import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import { type PhotoUpload, uploadPhoto } from "./photoUpload";
import { PAGE_SIZE, type Photo, PLANTS, useInvalidatePlants } from "./plants";
import type { components } from "./schema";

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
