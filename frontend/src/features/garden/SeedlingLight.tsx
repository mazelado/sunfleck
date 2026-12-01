import { Anchor, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { SeedlingLightInfo } from "../../api/garden";
import { RoomsPrompt } from "../places/RoomsPrompt";

/** Whether seedlings indoors get enough light where they are, month by month until they go
 * out; when not, the brightest spot Sunfleck knows, and a grow light. */
export function SeedlingLight({
  plantId,
  siteId,
  light,
}: {
  plantId: number;
  siteId: number | null;
  light: SeedlingLightInfo;
}) {
  const { t, i18n } = useTranslation();
  const number = (value: number) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(value);
  const monthName = (year: number, month: number) =>
    new Intl.DateTimeFormat(i18n.language, { month: "long" }).format(new Date(year, month - 1, 15));
  const needs = number(light.needs);
  const enough = light.months.length > 0 && light.months.every((month) => month.dli >= light.needs);
  const best = light.brightest;
  const bestName = best
    ? t("spots.name", {
        location: best.location_name,
        light:
          best.light_name ||
          (best.kind === "window"
            ? t("spots.window", { direction: t(`directions.${best.direction ?? "N"}`) })
            : t("places.growLight")),
      })
    : "";

  return (
    <Stack gap={4}>
      <Text size="sm" fw={500}>
        {t("seedlingLight.title")}
      </Text>
      {light.months.length === 0 ? (
        <Text size="sm">
          {t("seedlingLight.unknown")}{" "}
          <Anchor component={Link} to={`/plants/${String(plantId)}/edit`} inherit>
            {t("seedlingLight.addLight")}
          </Anchor>
        </Text>
      ) : (
        <>
          <Text size="sm">
            {light.months
              .map((month) =>
                t("seedlingLight.month", {
                  month: monthName(month.year, month.month),
                  dli: number(month.dli),
                }),
              )
              .join(" · ")}
          </Text>
          <Text size="sm">
            {enough ? t("seedlingLight.enough", { needs }) : t("seedlingLight.tooWeak", { needs })}
          </Text>
        </>
      )}
      {best && (
        <Text size="sm">
          {best.dli >= light.needs
            ? t("seedlingLight.brightestEnough", { name: bestName, dli: number(best.dli) })
            : t("seedlingLight.brightestWeak", { name: bestName, dli: number(best.dli) })}
        </Text>
      )}
      {!enough && (
        <Text size="sm">
          {t("seedlingLight.growLight", {
            hoursMin: light.grow_light_hours[0] ?? 0,
            hoursMax: light.grow_light_hours[1] ?? 0,
            cmMin: light.grow_light_distance_cm[0] ?? 0,
            cmMax: light.grow_light_distance_cm[1] ?? 0,
          })}
        </Text>
      )}
      {!enough && <RoomsPrompt rooms={light.rooms} siteId={siteId} />}
      <Text size="xs" c="dimmed">
        {t("seedlingLight.estimated")}
      </Text>
    </Stack>
  );
}
