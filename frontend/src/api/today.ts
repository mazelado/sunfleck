import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, EARLY_FRESHNESS_MS, unwrap } from "./client";
import type { components } from "./schema";

export type Today = components["schemas"]["TodayOut"];
export type Task = components["schemas"]["TaskOut"];
export type SiteConditions = components["schemas"]["SiteConditionsOut"];
export type EarlyWarning = components["schemas"]["WarningOut"];

// Under "plants", so logging care anywhere (which refreshes "plants") refreshes the list.
const TODAY = ["plants", "today"] as const;

function useInvalidatePlants() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["plants"] });
}

/** Overdue care, and care due in the next `daysAhead` days, soonest first. */
export function todayQuery(daysAhead = 7) {
  return queryOptions({
    queryKey: [...TODAY, daysAhead],
    queryFn: async () =>
      unwrap(await api.GET("/api/v1/today", { params: { query: { days_ahead: daysAhead } } })),
    staleTime: EARLY_FRESHNESS_MS,
  });
}

export function useToday(daysAhead = 7) {
  return useQuery(todayQuery(daysAhead));
}

/** Put care off until a day ("YYYY-MM-DD"), or with null, stop putting it off. */
export function useSnooze() {
  const invalidate = useInvalidatePlants();
  return useMutation({
    mutationFn: async ({ scheduleId, until }: { scheduleId: number; until: string | null }) =>
      unwrap(
        await api.PUT("/api/v1/care-schedules/{schedule_id}/snooze", {
          params: { path: { schedule_id: scheduleId } },
          body: { until },
        }),
      ),
    onSuccess: invalidate,
  });
}

/** Don't show an early warning about a plant for a while (30 days). */
export function usePutWarningAside() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      plantId,
      kind,
    }: {
      plantId: number;
      kind: "drying_out" | "still_here";
    }) => {
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/warnings/put-aside", {
          params: { path: { plant_id: plantId } },
          body: { kind },
        }),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TODAY }),
  });
}
