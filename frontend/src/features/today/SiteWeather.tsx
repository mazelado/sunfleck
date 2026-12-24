import { Alert, Group, Stack, Text } from "@mantine/core";
import { IconSnowflake } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { EarlyWarning, SiteConditions } from "../../api/today";
import { formatPrecipitation, formatTemperature } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { nightOfLow } from "./nightOfLow";
import { WEATHER_ICONS, weatherKind } from "./weatherCodes";

/** One home's weather: now and today, in two lines, and a warning when frost is likely. */
export function SiteWeather({
  conditions,
  warnings,
}: {
  conditions: SiteConditions;
  warnings: EarlyWarning[];
}) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const degrees = (celsius: number) => formatTemperature(celsius, units, i18n.language);
  const kind = conditions.weather_code === null ? null : weatherKind(conditions.weather_code);
  const WeatherIcon = kind ? WEATHER_ICONS[kind] : null;
  const now = [
    kind ? t(`weather.kinds.${kind}`) : null,
    conditions.temperature_c === null ? null : degrees(conditions.temperature_c),
  ].filter(Boolean);
  const today = [
    conditions.today_min_c !== null && conditions.today_max_c !== null
      ? t("weather.range", {
          min: degrees(conditions.today_min_c),
          max: degrees(conditions.today_max_c),
        })
      : null,
    conditions.precipitation_mm
      ? t("weather.rain", {
          amount: formatPrecipitation(conditions.precipitation_mm, units, i18n.language),
        })
      : null,
  ].filter(Boolean);
  // A night that has a note naming the plants it's too cold for doesn't need a general one.
  const noted = new Set(
    warnings
      .filter(
        (warning) =>
          warning.kind === "cold" && warning.plant.location?.site_id === conditions.site_id,
      )
      .map((warning) => warning.on),
  );

  return (
    <Stack gap="xs">
      <Group gap="sm" wrap="nowrap">
        {WeatherIcon && <WeatherIcon size={28} stroke={1.5} aria-hidden />}
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Text size="sm">
            <Text span inherit fw={600}>
              {conditions.site_name}
            </Text>
            {now.length > 0 && ` · ${now.join(", ")}`}
          </Text>
          {today.length > 0 && (
            <Text size="xs" c="dimmed">
              {t("weather.today")}: {today.join(" · ")}
            </Text>
          )}
        </Stack>
      </Group>
      {conditions.alerts
        .filter((alert) => alert.kind === "frost" && !noted.has(alert.on))
        .map((alert) => (
          <Alert key={alert.on} variant="light" color="cyan" icon={<IconSnowflake />} p="xs">
            <Text size="sm">
              {t("weather.frost", {
                when: nightOfLow(alert.on, conditions.today, t, i18n.language),
                low: degrees(Number(alert.details.min_c)),
              })}
            </Text>
          </Alert>
        ))}
    </Stack>
  );
}
