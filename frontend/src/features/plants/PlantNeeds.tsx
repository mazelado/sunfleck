import { Group, Text } from "@mantine/core";
import { IconDroplet, IconSeedling, IconSun } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { PlantSummary } from "../../api/plants";
import { URGENCY_TEXT } from "../care/urgency";
import { lightVerdict, nextCare } from "./glanceText";
import { VERDICT_COLOR } from "./lightVerdict";

const CARE_ICONS = { water: IconDroplet, fertilizer: IconSeedling };

/** In a list, what a plant needs next, coloured by how pressing it is, and its light, only when
 * it's too low. */
export function PlantNeeds({ plant }: { plant: PlantSummary }) {
  const { t, i18n } = useTranslation();
  const next = nextCare(plant.glance, t, i18n.language);
  const light = plant.glance.light ? lightVerdict(plant.glance.light) : null;
  const NextIcon = next ? CARE_ICONS[next.kind] : null;
  return (
    <>
      {next && NextIcon && (
        <Group gap={4} wrap="nowrap" align="flex-start">
          <NextIcon size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
          <Text
            size="sm"
            fw={next.urgency === "later" || next.urgency === null ? 400 : 600}
            c={next.urgency ? URGENCY_TEXT[next.urgency] : "dimmed"}
            lh={1.35}
          >
            {next.text}
          </Text>
        </Group>
      )}
      {(light === "low" || light === "aBitLow") && (
        <Group gap={4} wrap="nowrap">
          <IconSun
            size={16}
            aria-hidden
            color={VERDICT_COLOR[light === "low" ? "low" : "a_bit_low"]}
          />
          <Text size="sm" c="dimmed">
            {t("glance.lowLight")}
          </Text>
        </Group>
      )}
    </>
  );
}
