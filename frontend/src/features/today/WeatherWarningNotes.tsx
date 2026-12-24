import { todayIso } from "../../lib/dates";
import type { EarlyWarning, SiteConditions } from "../../api/today";
import { groupBy } from "./grouping";
import { WeatherWarningNote } from "./WeatherWarningNote";

/** Too cold or too hot for plants outside: one note for each kind and day. */
export function WeatherWarningNotes({
  warnings,
  sites,
}: {
  warnings: EarlyWarning[];
  sites: SiteConditions[];
}) {
  const weather = warnings.filter((warning) => warning.kind === "cold" || warning.kind === "hot");
  const groups = groupBy(weather, (warning) => `${warning.kind}|${warning.on ?? ""}`);
  // The day it is where the plants are; the device's day without a forecast's.
  const fallback = todayIso();
  const todayAt = (warning: EarlyWarning) =>
    sites.find((site) => site.site_id === warning.plant.location?.site_id)?.today ?? fallback;
  return (
    <>
      {[...groups].map(([key, group]) => {
        const [first] = group;
        if (!first?.on || (first.kind !== "cold" && first.kind !== "hot")) return null;
        return (
          <WeatherWarningNote
            key={key}
            kind={first.kind}
            on={first.on}
            today={todayAt(first)}
            warnings={group}
          />
        );
      })}
    </>
  );
}
