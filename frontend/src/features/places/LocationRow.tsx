import { Avatar, Group, Text, ThemeIcon } from "@mantine/core";
import { IconHome, IconPlant } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { Location } from "../../api/places";
import { RowLink } from "../../components/RowLink";
import { useUnits } from "../../lib/useUnits";
import { URGENCY_TEXT } from "../care/urgency";
import { describeSpot, lightWord } from "./describe";
import { missingForLight, roomLights } from "./roomLight";
import type { RoomPlants } from "./useRoomPlants";

/** A room or spot in a list, opening its page: its light, or what's missing to know it, and its
 * plants, with how many need care only when some do. */
export function LocationRow({
  siteId,
  location,
  plants,
}: {
  siteId: number;
  location: Location;
  plants: RoomPlants | undefined;
}) {
  const { t } = useTranslation();
  const units = useUnits();
  const indoor = location.kind === "indoor";
  const missing = missingForLight(location, t);
  const known = [
    // Indoors, the light it has; outdoors, that it is, its bed and its sun.
    ...(indoor ? roomLights(location, t) : describeSpot(location, t, units)),
    ...(location.light_now === null
      ? []
      : [
          t("places.lightNow", {
            light: t(`light.words.${lightWord(location.light_now)}`).toLowerCase(),
          }),
        ]),
  ].join(" · ");
  return (
    <RowLink
      to={`/places/${String(siteId)}/locations/${String(location.id)}`}
      leading={
        <ThemeIcon variant="light" color={indoor ? "leaf" : "blue"} radius="md" size="lg">
          {indoor ? <IconHome size={18} aria-hidden /> : <IconPlant size={18} aria-hidden />}
        </ThemeIcon>
      }
      title={location.name}
      description={
        <>
          {known}
          {missing && (
            <Text span inherit c="var(--mantine-color-text)">
              {known && " · "}
              {missing}
            </Text>
          )}
          {plants && (
            <Text inherit>
              {plants.count > 0
                ? t("places.plantCount", { count: plants.count })
                : t("places.noPlantsYet")}
              {plants.needCare > 0 && (
                <>
                  {" · "}
                  <Text span inherit fw={600} c={URGENCY_TEXT[plants.urgency]}>
                    {t("places.needCare", { count: plants.needCare })}
                  </Text>
                </>
              )}
            </Text>
          )}
        </>
      }
      aside={
        plants &&
        plants.photos.length > 0 && (
          <Group gap={6} wrap="nowrap">
            {plants.photos.map((photo) => (
              <Avatar key={photo} src={photo} alt="" radius="md" size={44} />
            ))}
          </Group>
        )
      }
    />
  );
}
