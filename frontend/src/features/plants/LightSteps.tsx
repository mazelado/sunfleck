import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Plant, PlantLightReport } from "../../api/plants";
import { useCareProfile } from "../../api/taxonomy";
import { formatNumber } from "../../lib/units";
import type { CareSteps } from "../care/careSteps";
import { StepLink } from "../care/StepLink";
import { TermText } from "../glossary/TermText";
import type { measuredLightSensor } from "../sensors/measuredLight";
import { LightSeasons } from "./LightSeasons";
import { LightSources } from "./LightSources";
import { MeasuredLight } from "./MeasuredLight";

interface LightStepsProps {
  plant: Plant;
  report: PlantLightReport | null | undefined;
  measured: ReturnType<typeof measuredLightSensor>;
  steps: CareSteps;
}

/**
 * Steps 2 to 4 of the light card: why (the windows and grow lights, or the spot's sun), the
 * numbers (mol/m²/day through the year, and what the care profile likes), and what a light
 * sensor measured. Each ends with a link to the next.
 */
export function LightSteps({ plant, report, measured, steps }: LightStepsProps) {
  const { t } = useTranslation();
  const indoor = plant.location?.kind === "indoor";
  const current = report?.seasons.find((s) => s.season === report.current_season);
  const next = (step: 3 | 4, label: string) => (
    <StepLink
      label={label}
      open={steps.isOpen(step)}
      onToggle={() => {
        steps.toggle(step);
      }}
    />
  );
  return (
    <>
      {steps.isOpen(2) && (
        <Stack gap="xs" align="flex-start">
          {indoor ? (
            <LightSources plant={plant} report={report} />
          ) : (
            <Text size="sm">{t("light.whyOutdoor")}</Text>
          )}
          {report && next(3, t("light.steps.numbers"))}
          {!report && measured && next(4, t("light.steps.measured"))}
        </Stack>
      )}
      {report && steps.isOpen(3) && (
        <Stack gap="xs" align="flex-start">
          <LightSeasons report={report} />
          <ProfileRange plant={plant} />
          {measured && next(4, t("light.steps.measured"))}
        </Stack>
      )}
      {measured && steps.isOpen(4) && (
        <MeasuredLight sensor={measured} estimate={current?.dli ?? null} />
      )}
    </>
  );
}

/** The light the plant's care profile likes, as a DLI range. */
function ProfileRange({ plant }: { plant: Plant }) {
  const { t, i18n } = useTranslation();
  const profile = useCareProfile(plant.care_profile?.key ?? null).data;
  if (!profile) {
    return null;
  }
  const number = (value: number) => formatNumber(value, i18n.language);
  return (
    <Text size="sm">
      <TermText
        text={t("light.profileRange", {
          profile: profile.name,
          min: number(profile.light.dli_min),
          max: number(profile.light.dli_max),
          ideal: number(profile.light.dli_ideal),
        })}
      />
    </Text>
  );
}
