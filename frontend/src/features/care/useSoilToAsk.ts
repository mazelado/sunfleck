import { type CareEvent, useTimeline } from "../../api/care";
import { useSchedules } from "../../api/schedules";
import { todayIso } from "../../lib/dates";
import { daysUntil } from "./scheduleText";

/** How long someone can be expected to remember how the soil was: in days. */
const REMEMBERED_DAYS = 3;

export interface SoilToAsk {
  event: CareEvent;
  /** Watered today, on a schedule: its row in the Care card asks, where it was just logged, and
   * otherwise the history. */
  inRow: boolean;
}

/**
 * The watering to ask "How was the soil?" about, if any. Only the latest one, so the history
 * doesn't nag; and not one estimated when the plant was added, since nobody saw the soil that day;
 * nor one from more than a few days ago, which nobody remembers.
 */
export function useSoilToAsk(plantId: number): SoilToAsk | null {
  const timeline = useTimeline(plantId);
  const schedules = useSchedules(plantId);
  const event = timeline.data?.pages
    .flatMap((page) => page.items)
    .find((item) => item.care_event?.care_type.counts_as_watering)?.care_event;
  if (!event || event.feedback || event.estimated) return null;
  if (daysUntil(todayIso(new Date(event.performed_at))) < -REMEMBERED_DAYS) return null;
  const inRow =
    !event.skipped &&
    todayIso(new Date(event.performed_at)) === todayIso() &&
    Boolean(schedules.data?.some((schedule) => schedule.care_type.id === event.care_type.id));
  return { event, inRow };
}
