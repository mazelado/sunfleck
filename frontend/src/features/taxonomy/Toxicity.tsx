import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { components } from "../../api/schema";
import { ToxicitySources } from "./ToxicitySources";

export type Toxicity = components["schemas"]["ToxicityOut"];

/** Known toxicity to pets, with its sources unless `brief`: a section of `SafetyNotice`. */
export function ToxicityDetails({ toxicity, brief }: { toxicity: Toxicity; brief: boolean }) {
  const { t } = useTranslation();
  const animals =
    toxicity.cats && toxicity.dogs
      ? t("toxicity.catsAndDogs")
      : toxicity.cats
        ? t("toxicity.cats")
        : t("toxicity.dogs");
  return (
    <Stack gap={4}>
      <Text size="sm" fw={700} c="var(--alert-color)">
        {t("toxicity.title", { animals })}
      </Text>
      {!brief && toxicity.note && <Text size="sm">{toxicity.note}</Text>}
      {!brief && <ToxicitySources sources={toxicity.sources} />}
    </Stack>
  );
}
