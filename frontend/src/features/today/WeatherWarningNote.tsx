import { Alert, Anchor, Group, List, Stack, Text } from "@mantine/core";
import { IconSnowflake, IconSun } from "@tabler/icons-react";
import { Fragment, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { EarlyWarning } from "../../api/today";
import { formatTemperature } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { WhyToggle } from "../care/WhyToggle";
import { addDays } from "./grouping";
import { nightOfLow } from "./nightOfLow";

// More plants than this are folded away, so a long list doesn't push care off the screen.
const NAMED = 3;

/**
 * Too cold or too hot on a day, for plants outside, each against its own care profile's
 * temperatures, with what to do (the Uvularia content review in docs/). One note per kind and
 * day, listing the plants; a long list is folded to the first few names.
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
  const long = warnings.length > NAMED;
  const [open, setOpen] = useState(false);
  const temperatures = warnings.map((warning) => warning.temperature_c ?? 0);
  const count = warnings.length;
  let when: string;
  if (cold) when = nightOfLow(on, today, t, i18n.language);
  else if (on <= today) when = t("warnings.today");
  else if (on === addDays(today, 1)) when = t("warnings.tomorrow");
  else when = t("warnings.onDay", { day: weekday });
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
        {long && !open ? (
          <Text size="sm">
            {cold
              ? t("warnings.cold.several", { low: degrees(Math.min(...temperatures)), count })
              : t("warnings.hot.several", { high: degrees(Math.max(...temperatures)), count })}{" "}
            {warnings.slice(0, NAMED).map((warning, index) => (
              <Fragment key={warning.plant.id}>
                {index > 0 && ", "}
                <Anchor
                  component={Link}
                  to={`/plants/${String(warning.plant.id)}`}
                  inherit
                  underline="always"
                >
                  {warning.plant.nickname}
                </Anchor>
              </Fragment>
            ))}
            …
          </Text>
        ) : (
          <List size="sm" spacing={2}>
            {warnings.map((warning) => (
              <List.Item key={warning.plant.id}>
                <Anchor
                  component={Link}
                  to={`/plants/${String(warning.plant.id)}`}
                  inherit
                  underline="always"
                >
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
        )}
        {long && (
          <Group>
            <WhyToggle
              shown={open}
              onToggle={setOpen}
              label={open ? t("warnings.showFewer") : t("warnings.showAll", { count })}
            />
          </Group>
        )}
        <Text size="sm">{cold ? t("warnings.cold.todo") : t("warnings.hot.todo")}</Text>
      </Stack>
    </Alert>
  );
}
