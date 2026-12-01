import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { IntervalChange } from "../../api/schedules";
import { useUnits } from "../../lib/useUnits";
import { formatDate } from "../plants/dates";
import { TermText } from "../glossary/TermText";
import { explainFactor } from "./scheduleText";

interface IntervalChangeNoteProps {
  change: IntervalChange;
}

/**
 * Why a schedule's interval moved, until the care is next done: "Less often since Mar 2:
 * every 10 days, was 7", and the factor that moved it most, as Why? says it.
 */
export function IntervalChangeNote({ change }: IntervalChangeNoteProps) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const { factor } = change;
  const headline = t(
    change.to_days > change.from_days
      ? "schedules.intervalChange.lessOften"
      : "schedules.intervalChange.moreOften",
    {
      date: formatDate(change.changed_on, i18n.language),
      count: change.to_days,
      was: change.from_days,
    },
  );
  const shown = factor?.after ?? factor?.before;
  const reason = shown ? explainFactor(shown, { t, locale: i18n.language, units }).text : null;
  return (
    <Text size="sm">
      {headline}
      {reason && (
        <>
          {" "}
          <TermText
            text={t(
              factor?.after
                ? "schedules.intervalChange.mostly"
                : "schedules.intervalChange.noLonger",
              {
                reason,
              },
            )}
          />
        </>
      )}
    </Text>
  );
}
