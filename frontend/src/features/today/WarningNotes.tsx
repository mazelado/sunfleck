import { todayIso } from "../../lib/dates";
import type { EarlyWarning, SiteConditions } from "../../api/today";
import { groupBy } from "./grouping";
import { WarningNote } from "./WarningNote";
import { WeatherWarningNote } from "./WeatherWarningNote";

/** Today's early warnings: the weather's first, grouped by kind and day, then each plant's. */
export function WarningNotes({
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
      {warnings
        .filter((warning) => warning.kind === "drying_out" || warning.kind === "still_here")
        .map((warning) => (
          <WarningNote key={`${String(warning.plant.id)}-${warning.kind}`} warning={warning} />
        ))}
    </>
  );
}
