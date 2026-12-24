import { Text, ThemeIcon } from "@mantine/core";
import { IconHome, IconPlant } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { Location } from "../../api/places";
import { RowLink } from "../../components/RowLink";
import { useUnits } from "../../lib/useUnits";
import { describeSpot } from "./describe";
import { missingForLight, roomLights } from "./roomLight";

/** A room or spot in a list: the light it has, or what's missing to know it, opening its page. */
export function LocationRow({ siteId, location }: { siteId: number; location: Location }) {
  const { t } = useTranslation();
  const units = useUnits();
  const indoor = location.kind === "indoor";
  const missing = missingForLight(location, t);
  // Indoors, the light it has; outdoors, that it is, its bed and its sun.
  const known = (indoor ? roomLights(location, t) : describeSpot(location, t, units)).join(" · ");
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
        </>
      }
    />
  );
}
