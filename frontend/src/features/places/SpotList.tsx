import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Spots } from "../../api/places";
import { RowLink } from "../../components/RowLink";
import { RoomsPrompt } from "./RoomsPrompt";
import { comparedToNow, fitText, spotName } from "./spotText";

/** How many of the best spots to show. */
const SHOWN = 5;

/** The spots that suit a plant or a wish, best first, each opening its room; or why there are
 * none; and, with too few rooms to compare, the prompt to add them. */
export function SpotList({ data }: { data: Spots }) {
  const { t, i18n } = useTranslation();
  if (data.care_profile === null) {
    return (
      <Text size="sm" c="dimmed">
        {t("spots.noProfile")}
      </Text>
    );
  }
  return (
    <Stack gap="xs">
      {data.items.length === 0 && (
        <Text size="sm" c="dimmed">
          {t("spots.none")}
        </Text>
      )}
      <Stack gap={0}>
        {data.items.slice(0, SHOWN).map((spot) => (
          <RowLink
            key={`${String(spot.location_id)}-${String(spot.light_source_id)}`}
            to={`/places/${String(spot.site_id)}/locations/${String(spot.location_id)}`}
            title={spotName(spot, t)}
            description={
              <>
                <Text inherit c="var(--mantine-color-text)">
                  {fitText(spot, t, i18n.language)}
                </Text>
                {spot.compared_to_now !== null &&
                  comparedToNow(spot.compared_to_now, t, i18n.language)}
              </>
            }
          />
        ))}
      </Stack>
      <RoomsPrompt rooms={data.rooms} siteId={data.site_id} />
      <Text size="xs" c="dimmed">
        {t("spots.estimated", { profile: data.care_profile })}
      </Text>
    </Stack>
  );
}
