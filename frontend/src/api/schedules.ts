import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type Schedule = components["schemas"]["ScheduleOut"];
export type Suggestion = components["schemas"]["SuggestionOut"];
export type Factor = components["schemas"]["FactorOut"];
export type IntervalChange = components["schemas"]["IntervalChangeOut"];
export type ScheduleMode = components["schemas"]["ScheduleMode"];
export type ScheduleInput = components["schemas"]["ScheduleIn"];
export type ScheduleChange = components["schemas"]["ScheduleChangeIn"];

// Schedules live under the plant's query key, so logging care or editing the plant (which
// refresh "plants") refreshes its schedules too.
const plantKey = (plantId: number) => ["plants", plantId] as const;

function useInvalidatePlant(plantId: number) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: plantKey(plantId) }),
      // The Today list (see today.ts).
      queryClient.invalidateQueries({ queryKey: ["plants", "today"] }),
    ]);
}

/** The plant's care schedules, each with when it's next due and why. */
export function useSchedules(plantId: number) {
  return useQuery({
    queryKey: [...plantKey(plantId), "schedules"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/schedules", {
          params: { path: { plant_id: plantId } },
        }),
      ),
  });
}

/** Schedules we'd suggest for care the plant has no schedule for yet. */
export function useRoutineSuggestion(plantId: number, enabled = true) {
  return useQuery({
    queryKey: [...plantKey(plantId), "routine-suggestion"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/routine-suggestion", {
          params: { path: { plant_id: plantId } },
        }),
      ),
    enabled,
  });
}

export function useAcceptRoutine(plantId: number) {
  const invalidate = useInvalidatePlant(plantId);
  return useMutation({
    mutationFn: async (items: ScheduleInput[]) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/routine", {
          params: { path: { plant_id: plantId } },
          body: { items },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useAddSchedule(plantId: number) {
  const invalidate = useInvalidatePlant(plantId);
  return useMutation({
    mutationFn: async (body: ScheduleInput) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/schedules", {
          params: { path: { plant_id: plantId } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useUpdateSchedule(plantId: number) {
  const invalidate = useInvalidatePlant(plantId);
  return useMutation({
    mutationFn: async ({ id, body }: { id: number; body: ScheduleChange }) =>
      unwrap(
        await api.PUT("/api/v1/care-schedules/{schedule_id}", {
          params: { path: { schedule_id: id } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useDeleteSchedule(plantId: number) {
  const invalidate = useInvalidatePlant(plantId);
  return useMutation({
    mutationFn: async (scheduleId: number) => {
      unwrap(
        await api.DELETE("/api/v1/care-schedules/{schedule_id}", {
          params: { path: { schedule_id: scheduleId } },
        }),
      );
    },
    onSuccess: invalidate,
  });
}

/** Match predicted watering to how often the person waters, turn the suggestion down for a
 * while, or go back to Sunfleck's own prediction. */
export function useRoutine(plantId: number) {
  const invalidate = useInvalidatePlant(plantId);
  const path = (scheduleId: number) => ({ params: { path: { schedule_id: scheduleId } } });
  return {
    accept: useMutation({
      mutationFn: async (scheduleId: number) =>
        unwrap(await api.POST("/api/v1/care-schedules/{schedule_id}/routine", path(scheduleId))),
      onSuccess: invalidate,
    }),
    dismiss: useMutation({
      mutationFn: async (scheduleId: number) =>
        unwrap(
          await api.POST("/api/v1/care-schedules/{schedule_id}/routine/dismiss", path(scheduleId)),
        ),
      onSuccess: invalidate,
    }),
    reset: useMutation({
      mutationFn: async (scheduleId: number) =>
        unwrap(await api.DELETE("/api/v1/care-schedules/{schedule_id}/routine", path(scheduleId))),
      onSuccess: invalidate,
    }),
  };
}

/** Give a new plant the routine suggested for it: the care it recommends, as suggested. Whether
 * there was any: without a species, there may be none. */
export async function acceptSuggestedRoutine(plantId: number): Promise<boolean> {
  const suggestions = unwrap(
    await api.GET("/api/v1/plants/{plant_id}/routine-suggestion", {
      params: { path: { plant_id: plantId } },
    }),
  );
  const items = suggestions
    .filter((item) => item.recommended)
    .map((item) => ({
      care_type_id: item.care_type.id,
      mode: item.mode,
      fixed_interval_days: item.mode === "fixed" ? item.fixed_interval_days : null,
      enabled: true,
    }));
  if (items.length > 0) {
    unwrap(
      await api.POST("/api/v1/plants/{plant_id}/routine", {
        params: { path: { plant_id: plantId } },
        body: { items },
      }),
    );
  }
  return items.length > 0;
}

export type HistoryEntry = components["schemas"]["HistoryEntryOut"];

/** The care given for a schedule, newest first, each next to what was predicted then. */
export function useScheduleHistory(schedule: Schedule, enabled = true) {
  return useQuery({
    // Under the plant's key, so logging care refreshes it.
    queryKey: [...plantKey(schedule.plant_id), "schedules", schedule.id, "history"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/care-schedules/{schedule_id}/history", {
          params: { path: { schedule_id: schedule.id } },
        }),
      ),
    enabled,
  });
}

export type MonthOfCare = components["schemas"]["MonthOut"];
export type Usage = components["schemas"]["UsageOut"];

/** A watering schedule's last 12 months: how often, next to what was predicted. */
export function useScheduleYear(schedule: Schedule) {
  return useQuery({
    queryKey: [...plantKey(schedule.plant_id), "schedules", schedule.id, "year"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/care-schedules/{schedule_id}/year", {
          params: { path: { schedule_id: schedule.id } },
        }),
      ),
  });
}

/** How Sunfleck learns a watering schedule: its soil answers, and why its interval changed. */
export function useScheduleLearning(schedule: Schedule, enabled = true) {
  return useQuery({
    queryKey: [...plantKey(schedule.plant_id), "schedules", schedule.id, "learning"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/care-schedules/{schedule_id}/learning", {
          params: { path: { schedule_id: schedule.id } },
        }),
      ),
    enabled,
  });
}

export type SoilSummary = components["schemas"]["SoilSummaryOut"];
export type SoilPeriod = components["schemas"]["SoilPeriodOut"];

/** How often the soil was too dry, just right or still wet when watering, recently and
 * before. Watering schedules only. */
export function useSoilSummary(schedule: Schedule, enabled = true) {
  return useQuery({
    queryKey: [...plantKey(schedule.plant_id), "schedules", schedule.id, "soil-summary"],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/care-schedules/{schedule_id}/soil-summary", {
          params: { path: { schedule_id: schedule.id } },
        }),
      ),
    enabled,
  });
}
