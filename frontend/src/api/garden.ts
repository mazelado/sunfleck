import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, EARLY_FRESHNESS_MS, unwrap } from "./client";
import type { components } from "./schema";

export type Seed = components["schemas"]["SeedOut"];
export type SeedInput = components["schemas"]["SeedIn"];
export type Calendar = components["schemas"]["SowingCalendarOut"];
export type Harvest = components["schemas"]["HarvestOut"];
export type HarvestInput = components["schemas"]["HarvestIn"];
export type HarvestUnit = NonNullable<HarvestInput["unit"]>;
export type CalendarEntry = components["schemas"]["SowingEntryOut"];
export type PlantSowing = components["schemas"]["PlantSowingOut"];
export type Sowing = components["schemas"]["SowingOut"];
export type SowingInput = components["schemas"]["SowingIn"];

const SEEDS = ["seeds"] as const;

export const seedsQuery = queryOptions({
  queryKey: SEEDS,
  // The whole list: it answers everything up to 500 unless asked for a page.
  queryFn: async () => unwrap(await api.GET("/api/v1/seeds")).items,
  staleTime: EARLY_FRESHNESS_MS,
});

export function useSeeds() {
  return useQuery(seedsQuery);
}

/** The sowing calendar at a site (by default the first with frost dates). */
export function useCalendar(siteId: number | null, enabled = true) {
  return useQuery({
    queryKey: ["calendar", siteId],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/calendar", {
          params: { query: siteId === null ? {} : { site_id: siteId } },
        }),
      ),
    enabled,
  });
}

/** The seeds were sown: they become a plant, with its sowing. */
export function useSown() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      seedId,
      locationId,
      sownOn,
      indoors,
    }: {
      seedId: number;
      locationId: number | null;
      sownOn: string;
      /** Null: worked out from the room, or the crop. */
      indoors: boolean | null;
    }) =>
      unwrap(
        await api.POST("/api/v1/seeds/{seed_id}/sown", {
          params: { path: { seed_id: seedId } },
          body: { location_id: locationId, sown_on: sownOn, indoors },
        }),
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["plants"] }),
        // It says what's been sown.
        queryClient.invalidateQueries({ queryKey: ["calendar"] }),
      ]),
  });
}

function useInvalidateSeeds() {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: SEEDS });
    await queryClient.invalidateQueries({ queryKey: ["calendar"] });
  };
}

export function useSaveSeed() {
  const invalidate = useInvalidateSeeds();
  return useMutation({
    mutationFn: async ({ id, body }: { id?: number; body: SeedInput }) =>
      id === undefined
        ? unwrap(await api.POST("/api/v1/seeds", { body }))
        : unwrap(
            await api.PUT("/api/v1/seeds/{seed_id}", { params: { path: { seed_id: id } }, body }),
          ),
    onSuccess: invalidate,
  });
}

export function useDeleteSeed() {
  const invalidate = useInvalidateSeeds();
  return useMutation({
    mutationFn: async (seedId: number) => {
      unwrap(
        await api.DELETE("/api/v1/seeds/{seed_id}", { params: { path: { seed_id: seedId } } }),
      );
    },
    onSuccess: invalidate,
  });
}

export function useHarvests(plantId: number, enabled = true) {
  return useQuery({
    queryKey: ["harvests", plantId],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/harvests", {
          params: { path: { plant_id: plantId } },
        }),
      ),
    enabled,
  });
}

export function useLogHarvest(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: HarvestInput) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/harvests", {
          params: { path: { plant_id: plantId } },
          body,
        }),
      ),
    // A first harvest is a milestone.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["harvests", plantId] }),
        queryClient.invalidateQueries({ queryKey: ["plants", plantId, "milestones"] }),
        queryClient.invalidateQueries({ queryKey: ["milestones"] }),
      ]),
  });
}

export function useDeleteHarvest(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (harvestId: number) => {
      unwrap(
        await api.DELETE("/api/v1/harvests/{harvest_id}", {
          params: { path: { harvest_id: harvestId } },
        }),
      );
    },
    // A first harvest is a milestone.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["harvests", plantId] }),
        queryClient.invalidateQueries({ queryKey: ["plants", plantId, "milestones"] }),
        queryClient.invalidateQueries({ queryKey: ["milestones"] }),
      ]),
  });
}

/** When and where a plant was sown, if it's known to be grown from seed. */
export function usePlantSowing(plantId: number) {
  return useQuery({
    queryKey: ["plants", plantId, "sowing"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/sowing", {
          params: { path: { plant_id: plantId } },
        }),
      ),
  });
}

function useInvalidatePlantSowing(plantId: number) {
  const queryClient = useQueryClient();
  // The plant too: it's now grown from seed.
  return () => queryClient.invalidateQueries({ queryKey: ["plants", plantId] });
}

export function useSaveSowing(plantId: number) {
  const invalidate = useInvalidatePlantSowing(plantId);
  return useMutation({
    mutationFn: async (body: SowingInput) =>
      unwrap(
        await api.PUT("/api/v1/plants/{plant_id}/sowing", {
          params: { path: { plant_id: plantId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteSowing(plantId: number) {
  const invalidate = useInvalidatePlantSowing(plantId);
  return useMutation({
    mutationFn: async () => {
      unwrap(
        await api.DELETE("/api/v1/plants/{plant_id}/sowing", {
          params: { path: { plant_id: plantId } },
        }),
      );
    },
    onSuccess: invalidate,
  });
}

export type WishCalendarEntry = components["schemas"]["WishSowingEntryOut"];
export type SowingDates = components["schemas"]["PlaceSowingDatesOut"];

/** When to sow, plant out and harvest a crop at each of the household's places. */
export function useSowingDates(taxonId: number) {
  return useQuery({
    queryKey: ["sowing-dates", taxonId],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/species/{taxon_id}/sowing-dates", {
          params: { path: { taxon_id: taxonId } },
        }),
      ).items,
  });
}

/** The crops that can be sown now at the calendar's place, with or without their seeds. */
export function useStartNow(siteId: number | null, enabled = true) {
  return useQuery({
    queryKey: ["calendar", "start-now", siteId],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/calendar/start-now", {
          params: { query: siteId === null ? {} : { site_id: siteId } },
        }),
      ),
    enabled,
  });
}

export type ComingUp = components["schemas"]["ComingUpOut"];

/** The seedlings came up on that day, or (null) haven't yet. */
export function useCameUp(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (cameUpOn: string | null) =>
      unwrap(
        await api.PUT("/api/v1/plants/{plant_id}/sowing/came-up", {
          params: { path: { plant_id: plantId } },
          body: { came_up_on: cameUpOn },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["plants", plantId, "sowing"] }),
  });
}

export type HardeningOff = components["schemas"]["HardeningOut"];

/** For Today: the seedlings to start hardening off, or hardening off, today. */
export const hardeningOffQuery = queryOptions({
  queryKey: ["hardening-off"],
  queryFn: async () => unwrap(await api.GET("/api/v1/hardening-off")).items,
  staleTime: EARLY_FRESHNESS_MS,
});

export function useHardeningOff(enabled = true) {
  return useQuery({ ...hardeningOffQuery, enabled });
}

/** Hardening off started on that day, or (null) hasn't yet. */
export function useStartHardening(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (hardeningFrom: string | null) =>
      unwrap(
        await api.PUT("/api/v1/plants/{plant_id}/sowing/hardening-off", {
          params: { path: { plant_id: plantId } },
          body: { hardening_from: hardeningFrom },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["hardening-off"] });
      await queryClient.invalidateQueries({ queryKey: ["plants", plantId, "sowing"] });
    },
  });
}

export type PlantingOut = components["schemas"]["PlantingOutOut"];

/** It was planted out on that day, moving to an outdoor location if one is chosen; or (null)
 * it hasn't been yet. */
export function usePlantedOut(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ on, locationId }: { on: string | null; locationId: number | null }) =>
      unwrap(
        await api.PUT("/api/v1/plants/{plant_id}/sowing/planted-out", {
          params: { path: { plant_id: plantId } },
          body: { planted_out_on: on, location_id: locationId },
        }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["hardening-off"] });
      // The plant too: it may have moved.
      await queryClient.invalidateQueries({ queryKey: ["plants", plantId] });
    },
  });
}

export type SeedlingLightInfo = components["schemas"]["SeedlingLightOut"];
