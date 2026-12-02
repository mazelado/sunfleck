import { useQuery } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type Report = components["schemas"]["ReportOut"];

/** The household's whole care log as a spreadsheet (CSV), for any member. */
export const CARE_LOG_CSV_URL = "/api/v1/household/care-log.csv";
export type MonthOnTime = components["schemas"]["MonthOnTimeOut"];
export type PlantAnswers = components["schemas"]["PlantAnswersOut"];

/** Looking back: the household's care over the last 12 months. */
export function useHouseholdReport() {
  return useQuery({
    queryKey: ["household", "report"],
    queryFn: async () => unwrap(await api.GET("/api/v1/household/report")),
  });
}
