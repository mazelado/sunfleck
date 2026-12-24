import { Anchor, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Plant } from "../../api/plants";
import { SafetyNotice } from "../taxonomy/SafetyNotice";

/**
 * Whether a plant is known to harm pets or people. What isn't known is said too, since silence
 * reads as "safe"; without a species there's nothing to look up, so it asks for that.
 */
export function PlantSafety({ plant, canEdit }: { plant: Plant; canEdit: boolean }) {
  const { t } = useTranslation();
  if (plant.species) {
    const { toxicity, harmful_to_people: harm, harmful_kinds: kinds } = plant.species;
    return <SafetyNotice toxicity={toxicity} harm={harm} kinds={kinds} showUnknown brief />;
  }
  return (
    <Text size="sm" c="dimmed">
      {t("toxicity.noSpecies")}{" "}
      {canEdit && (
        <Anchor component={Link} to={`/plants/${String(plant.id)}/edit`} inherit td="underline">
          {t("toxicity.chooseSpecies")}
        </Anchor>
      )}
    </Text>
  );
}
