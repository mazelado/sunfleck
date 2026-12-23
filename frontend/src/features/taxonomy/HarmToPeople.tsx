import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { components } from "../../api/schema";
import { ToxicitySources } from "./ToxicitySources";

export type Harm = components["schemas"]["HarmToPeopleOut"];

/**
 * Known harm to people: how serious it is if eaten, and whether touching it irritates skin,
 * with its notes and sources unless `brief`. A section of `SafetyNotice`.
 */
export function HarmToPeopleDetails({ harm, brief }: { harm: Harm; brief: boolean }) {
  const { t } = useTranslation();
  const title = {
    low: t("toxicity.people.low"),
    medium: t("toxicity.people.medium"),
    high: t("toxicity.people.high"),
  };
  return (
    <Stack gap={4}>
      <Text size="sm" fw={700} c="var(--alert-color)">
        {harm.if_eaten ? title[harm.if_eaten] : t("toxicity.people.skinOnly")}
      </Text>
      {harm.if_eaten && harm.skin && <Text size="sm">{t("toxicity.people.skin")}</Text>}
      {!brief && harm.note && <Text size="sm">{harm.note}</Text>}
      {!brief && <ToxicitySources sources={harm.sources} />}
    </Stack>
  );
}
