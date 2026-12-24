import { Anchor, Paper, Stack, Text } from "@mantine/core";

import type { EarlyWarning, SiteConditions } from "../../api/today";
import { SiteWeather } from "./SiteWeather";

const SOURCES: Record<string, string> = {
  "Weather data by Open-Meteo.com": "https://open-meteo.com/",
};

/** The weather at each home from a plugin, in one card: now, today, and frost. */
export function WeatherCard({
  sites,
  warnings,
}: {
  sites: SiteConditions[];
  warnings: EarlyWarning[];
}) {
  const sources = [...new Set(sites.map((site) => site.attribution))];
  return (
    <Paper withBorder radius="lg" p="sm">
      <Stack gap="xs">
        {sites.map((site) => (
          <SiteWeather
            key={`${String(site.site_id)}-${site.plugin_id}`}
            conditions={site}
            warnings={warnings}
          />
        ))}
        {sources.map((source) => (
          <Text key={source} size="xs" c="dimmed">
            {SOURCES[source] ? (
              <Anchor
                href={SOURCES[source]}
                target="_blank"
                rel="noreferrer"
                inherit
                c="dimmed"
                className="sunfleck-text-button"
              >
                {source}
              </Anchor>
            ) : (
              source
            )}
          </Text>
        ))}
      </Stack>
    </Paper>
  );
}
