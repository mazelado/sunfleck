import { type Strength, useLastFertilizing } from "../../api/fertilizers";
import { useSchedules } from "../../api/schedules";
import type { FertilizingValue } from "./FertilizingFields";

/**
 * What logging fertilizing starts from: the fertilizer and strength used last time for the
 * plant. With no strength from last time, the strength its care profile gives, if any (and if
 * last time's fertilizer, if any, is mixed). Undefined until it's known.
 */
export function useStartingFertilizing(
  plantId: number,
  enabled: boolean,
): FertilizingValue | undefined {
  const last = useLastFertilizing(plantId, enabled).data;
  const schedules = useSchedules(plantId).data;
  if (!last || !schedules) {
    return undefined;
  }
  const profileStrength = schedules
    .find((schedule) => schedule.care_type.key === "fertilize")
    ?.factors.find((factor) => factor.code === "fertilize_strength")?.details.strength as
    Strength | null | undefined;
  const mixed = !last.fertilizer || last.fertilizer.form === "liquid";
  return {
    fertilizerId: last.fertilizer ? String(last.fertilizer.id) : null,
    strength: last.strength ?? (mixed ? (profileStrength ?? null) : null),
  };
}
