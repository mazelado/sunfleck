import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { components } from "../../api/schema";
import { ToxicitySources } from "./ToxicitySources";

export type Toxicity = components["schemas"]["ToxicityOut"];

/** Known toxicity to pets, with its sources: a section of `SafetyNotice`. */
export function ToxicityDetails({ toxicity }: { toxicity: Toxicity }) {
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
      {toxicity.note && <Text size="sm">{toxicity.note}</Text>}
      <ToxicitySources sources={toxicity.sources} />
    </Stack>
  );
}
