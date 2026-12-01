import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type SowingDates, useSowingDates } from "../../api/garden";
import { localDate } from "../garden/dates";

/** A crop's dates at each of the household's places, from their frost dates: "At Home: sow
 * indoors Feb 25 – Mar 11 · plant out Apr 22 – May 6 · first harvest from Jun 21", and what's
 * left when it's too late to sow indoors. */
export function CropDates({ taxonId }: { taxonId: number }) {
  const places = useSowingDates(taxonId).data ?? [];
  const timed = places.filter((place) => place.steps.length > 0);
  if (timed.length === 0) {
    return null;
  }
  return (
    <Stack gap={4}>
      {timed.map((place) => (
        <PlaceDates key={place.site_id} place={place} />
      ))}
    </Stack>
  );
}

function PlaceDates({ place }: { place: SowingDates }) {
  const { t, i18n } = useTranslation();
  const format = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short" });
  const day = (iso: string) => format.format(localDate(iso));
  const steps = place.steps.map((step) =>
    step.action === "harvest"
      ? t("cropDates.harvest", { date: day(step.starts_on) })
      : t(`cropDates.steps.${step.action}`, {
          dates: `${day(step.starts_on)} – ${day(step.ends_on)}`,
        }),
  );
  const late = place.too_late;
  return (
    <>
      <Text size="sm">
        {t("cropDates.at", { site: place.site_name, steps: steps.join(" · ") })}
      </Text>
      {late && (
        <Text size="sm" c="dimmed">
          {[
            t("cropDates.tooLate", { site: place.site_name }),
            late.sow_outdoors_from &&
              t("cropDates.sowOutdoors", { date: day(late.sow_outdoors_from) }),
            late.plant_out_from && t("cropDates.youngPlants", { date: day(late.plant_out_from) }),
            !late.sow_outdoors_from && !late.plant_out_from && t("cropDates.nothingLeft"),
          ]
            .filter(Boolean)
            .join(" ")}
        </Text>
      )}
    </>
  );
}
