import { Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type Plant, usePlantLight } from "../../api/plants";
import { usePlantSensors } from "../../api/sensors";
import { useCareSteps } from "../care/careSteps";
import { WhyToggle } from "../care/WhyToggle";
import { LightFindings } from "../findings/LightFindings";
import { BestSpot } from "../places/BestSpot";
import { measuredLightSensor } from "../sensors/measuredLight";
import { LightRing } from "./LightRing";
import { LightSteps } from "./LightSteps";
import { VERDICT_COLOR, type Verdict } from "./lightVerdict";
import { MissingLight } from "./MissingLight";

/**
 * A plant's light in one card, in the same steps as the care cards: whether it gets enough now
 * and what to do if not (or, when its light isn't known, what to add), with the spot that would
 * suit it best; then Why? (the windows and lamps that reach it), the numbers, and what a light
 * sensor measured.
 */
export function LightCard({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  const { data: report, isSuccess } = usePlantLight(plant.id);
  const measured = measuredLightSensor(usePlantSensors(plant.id).data?.items);
  const steps = useCareSteps();
  const indoor = plant.location?.kind === "indoor";
  const missing = isSuccess && !report && Boolean(plant.location && plant.care_profile);
  const seasons = report?.seasons ?? [];
  const current = seasons.find((s) => s.season === report?.current_season);
  const list = (some: typeof seasons) =>
    some.length === seasons.length
      ? t("light.allYear")
      : t("light.inSeasons", {
          seasons: some
            .map((s) => t(`guide.seasons.${s.season as "spring"}`).toLowerCase())
            .join(", "),
        });
  const dim = seasons.filter((s) => s.verdict === "low" || s.verdict === "a_bit_low");
  const bright = seasons.filter((s) => s.verdict === "bright");
  // Why? has something to say about an indoor plant's lights, or an outdoor spot's sun.
  const why = indoor || Boolean(report);

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="md">
        <Title order={2} fz="h4">
          {t("light.title")}
        </Title>
        {current && (
          <Group gap="sm" wrap="nowrap" align="flex-start">
            {plant.glance.light && <LightRing light={plant.glance.light} />}
            {/* The answer first, and what to do about it; the details after. */}
            <Stack gap={4}>
              <Text fw={600} c={VERDICT_COLOR[current.verdict as Verdict]}>
                {t(`light.answer.${current.verdict as Verdict}`, { name: plant.nickname })}
              </Text>
              {dim.length > 0 && <Text size="sm">{t("light.tipDim", { seasons: list(dim) })}</Text>}
              {bright.length > 0 && (
                <Text size="sm">{t("light.tipBright", { seasons: list(bright) })}</Text>
              )}
            </Stack>
          </Group>
        )}
        {missing && <MissingLight plant={plant} />}
        <LightFindings plant={plant} />
        {!current && !missing && <Text size="sm">{t("spots.intro")}</Text>}
        <BestSpot plant={plant} />
        {(why || measured) && (
          <Text size="sm" c="dimmed">
            {why && (
              <WhyToggle
                about={t("light.title")}
                shown={steps.isOpen(2)}
                onToggle={() => {
                  steps.toggle(2);
                }}
              />
            )}
            {why && measured && " · "}
            {measured && (
              <WhyToggle
                label={t("light.measuredLink")}
                shown={steps.isOpen(4)}
                onToggle={() => {
                  steps.toggle(4);
                }}
              />
            )}
          </Text>
        )}
        <LightSteps plant={plant} report={report} measured={measured} steps={steps} />
      </Stack>
    </Paper>
  );
}
