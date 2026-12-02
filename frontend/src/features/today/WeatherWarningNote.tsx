import { Alert, Anchor, List, Stack, Text } from "@mantine/core";
import { IconSnowflake, IconSun } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { EarlyWarning } from "../../api/today";
import { formatTemperature } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { addDays } from "./grouping";

/**
 * Too cold or too hot on a day, for plants outside, each against its own care profile's
 * temperatures, with what to do (the Uvularia content review in docs/). One note per kind and
 * day, listing the plants.
 */
export function WeatherWarningNote({
  kind,
  on,
  today,
  warnings,
}: {
  kind: "cold" | "hot";
  on: string;
  today: string;
  warnings: EarlyWarning[];
}) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const degrees = (celsius: number | null | undefined) =>
    formatTemperature(celsius ?? 0, units, i18n.language);
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: "long" }).format(
    new Date(`${on}T12:00:00`),
  );
  const cold = kind === "cold";
  let when: string;
  if (on <= today) when = cold ? t("weather.tonight") : t("warnings.today");
  else if (on === addDays(today, 1))
    when = cold ? t("weather.tomorrowNight") : t("warnings.tomorrow");
  else when = cold ? t("weather.nightOf", { day: weekday }) : t("warnings.onDay", { day: weekday });
  return (
    <Alert
      variant="light"
      color={cold ? "cyan" : "yellow"}
      icon={cold ? <IconSnowflake /> : <IconSun />}
    >
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {cold ? t("warnings.cold.title", { when }) : t("warnings.hot.title", { when })}
        </Text>
        <List size="sm" spacing={2}>
          {warnings.map((warning) => (
            <List.Item key={warning.plant.id}>
              <Anchor component={Link} to={`/plants/${String(warning.plant.id)}`} inherit>
                {warning.plant.nickname}
              </Anchor>
              {": "}
              {cold
                ? t("warnings.cold.plant", {
                    low: degrees(warning.temperature_c),
                    limit: degrees(warning.limit_c),
                  })
                : t("warnings.hot.plant", {
                    high: degrees(warning.temperature_c),
                    limit: degrees(warning.limit_c),
                  })}
            </List.Item>
          ))}
        </List>
        <Text size="sm">{cold ? t("warnings.cold.todo") : t("warnings.hot.todo")}</Text>
      </Stack>
    </Alert>
  );
}
