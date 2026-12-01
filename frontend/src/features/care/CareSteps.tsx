import { Anchor } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Schedule } from "../../api/schedules";
import type { CareSteps as Steps } from "./careSteps";
import { FactorList } from "./FactorList";
import { ScheduleNumbers } from "./ScheduleNumbers";
import { YourMeasurements } from "./YourMeasurements";

interface CareStepsProps {
  schedule: Schedule;
  careName: string;
  plantName: string;
  steps: Steps;
  /** Whether the care has been logged, so there are measurements to show. */
  logged: boolean;
}

/**
 * Steps 2 to 4 of a care card, below its row: why, the numbers, your measurements. Each ends
 * with a link to the next that says what it adds.
 */
export function CareSteps({ schedule, careName, plantName, steps, logged }: CareStepsProps) {
  const { t } = useTranslation();
  // The numbers are for predictions with an interval: not a fixed schedule, nor a resting one.
  const numbers = schedule.mode === "predicted" && schedule.interval_days !== null;
  // A link to the next step: a sentence, so unlike Why? it wraps on a phone.
  const next = (step: 3 | 4, label: string) => (
    <Anchor
      component="button"
      type="button"
      size="sm"
      ta="left"
      pl={34}
      aria-expanded={steps.isOpen(step)}
      onClick={() => {
        steps.toggle(step);
      }}
    >
      {label}
    </Anchor>
  );
  return (
    <>
      {steps.isOpen(2) && (
        <>
          <FactorList
            factors={schedule.factors}
            label={t("schedules.whyTitle", { name: careName })}
          />
          {numbers &&
            next(
              3,
              schedule.care_type.counts_as_watering
                ? t("schedules.steps.numbersWater")
                : t("schedules.steps.numbersFertilize"),
            )}
          {!numbers && logged && next(4, t("schedules.steps.measurements"))}
        </>
      )}
      {numbers && steps.isOpen(3) && (
        <>
          <ScheduleNumbers
            schedule={schedule}
            label={t("schedules.numbersTitle", { name: careName })}
          />
          {logged && next(4, t("schedules.steps.measurements"))}
        </>
      )}
      {steps.isOpen(4) && (
        <YourMeasurements
          schedule={schedule}
          plantName={plantName}
          label={t("schedules.historyTitle", { name: careName })}
        />
      )}
    </>
  );
}
