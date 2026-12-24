import { Group, Stack, Text, ThemeIcon } from "@mantine/core";
import {
  type Icon,
  IconDroplet,
  IconFlask,
  IconMoon,
  IconMist,
  IconSun,
  IconTemperature,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { CareProfile } from "../../api/taxonomy";
import { formatTemperature } from "../../lib/units";
import { TermText } from "../glossary/TermText";
import { useUnits } from "../../lib/useUnits";
import { letDryText } from "./letDryText";
import { lightLevel } from "./lightLevels";
import { LightNeeds } from "./LightNeeds";
import { forHemisphere, formatMonths } from "./months";

interface CareProfileFactsProps {
  profile: CareProfile;
  /** Whether the plant is in the southern hemisphere, which shifts the months. */
  southern: boolean;
  /** Without the watering, where the page shows it on its own. */
  withoutWater?: boolean;
}

/** The essentials of a care profile, in plain words: water, light, humidity, and so on. */
export function CareProfileFacts({ profile, southern, withoutWater }: CareProfileFactsProps) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const months = (list: number[]) => formatMonths(forHemisphere(list, southern), i18n.language);
  const temperature = (celsius: number) => formatTemperature(celsius, units, i18n.language);
  const fertilizingText = (fertilizing: NonNullable<CareProfile["fertilizing"]>) => {
    const when =
      fertilizing.pause_months_north.length > 0
        ? t("guide.fertilizePause", {
            days: fertilizing.interval_days,
            months: months(fertilizing.pause_months_north),
          })
        : t("guide.fertilizeEvery", { days: fertilizing.interval_days });
    return fertilizing.strength
      ? t("guide.fertilizeStrength", {
          when,
          strength: t(`fertilizers.strengthsAfterName.${fertilizing.strength}`),
        })
      : when;
  };

  const days = Object.values(profile.watering.interval_days).filter(
    (value): value is number => value !== null,
  );
  const min = Math.min(...days);
  const max = Math.max(...days);
  const water =
    days.length === 0
      ? t("guide.waterOnlyDry")
      : min === max
        ? t("guide.waterEveryOne", { days: min })
        : t("guide.waterEvery", { min, max });
  const { temperature_c: temp, fertilizing } = profile;

  const facts: [Icon, string, string, ReactNode?][] = [
    [
      IconSun,
      t("guide.light"),
      t(`guide.lightLevel.${lightLevel(profile.light.dli_ideal)}`),
      <LightNeeds key="light" light={profile.light} />,
    ],
    [IconMist, t("guide.humidity"), t(`guide.humidityLevel.${profile.humidity}`)],
    [
      IconTemperature,
      t("guide.temperature"),
      t("guide.temperatureRange", {
        idealMin: temperature(temp.ideal_min),
        idealMax: temperature(temp.ideal_max),
        min: temperature(temp.min),
        max: temperature(temp.max),
      }),
    ],
    [
      IconFlask,
      t("guide.fertilize"),
      fertilizing === null ? t("guide.neverFertilize") : fertilizingText(fertilizing),
    ],
  ];
  if (!withoutWater) {
    facts.unshift([IconDroplet, t("guide.water"), water, letDryText(profile, t)]);
  }
  if (profile.dormancy_months_north.length > 0) {
    facts.push([
      IconMoon,
      t("guide.dormancy"),
      t("guide.restMonths", { months: months(profile.dormancy_months_north) }),
    ]);
  }

  return (
    <Stack component="ul" role="list" gap="sm" m={0} p={0} style={{ listStyle: "none" }}>
      {facts.map(([FactIcon, label, value, detail]) => (
        <Group key={label} component="li" gap="sm" wrap="nowrap" align="flex-start">
          <ThemeIcon variant="light" radius="xl" aria-hidden>
            <FactIcon size={16} />
          </ThemeIcon>
          <Stack gap={0} style={{ minWidth: 0, flexGrow: 1 }}>
            <Text size="xs" c="dimmed">
              <TermText text={label} />
            </Text>
            <Text size="sm">
              <TermText text={value} />
            </Text>
            {typeof detail === "string" ? (
              <Text size="xs" c="dimmed">
                <TermText text={detail} />
              </Text>
            ) : (
              detail
            )}
          </Stack>
        </Group>
      ))}
    </Stack>
  );
}
