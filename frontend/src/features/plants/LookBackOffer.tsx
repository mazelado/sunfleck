import { Anchor, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Plant } from "../../api/plants";

/**
 * On a plant that died: a quiet offer to look back at what happened, never shown unasked (the
 * Uvularia plan, C3). It's there as long as the plant is.
 */
export function LookBackOffer({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  if (plant.status !== "deceased") return null;
  return (
    <Text size="sm" c="dimmed">
      {t("lookBack.offer", { plant: plant.nickname })}{" "}
      <Anchor component={Link} to={`/plants/${String(plant.id)}/looking-back`} inherit>
        {t("lookBack.offerLink")}
      </Anchor>{" "}
      {t("lookBack.offerWhy")}
    </Text>
  );
}
