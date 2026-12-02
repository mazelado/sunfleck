import { Button, Group } from "@mantine/core";
import { IconStethoscope } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Plant } from "../../api/plants";
import { LOOKED_AFTER } from "./lookedAfter";

/** "What's wrong?", for everyone, on a plant that's looked after: the symptom guide. */
export function SymptomGuideButton({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  if (!LOOKED_AFTER.has(plant.status)) return null;
  return (
    <Group>
      <Button
        component={Link}
        to={`/plants/${String(plant.id)}/symptoms`}
        variant="light"
        color="grape"
        size="xs"
        leftSection={<IconStethoscope size={14} />}
      >
        {t("symptomGuide.button")}
      </Button>
    </Group>
  );
}
