import { Anchor, Stack, Text } from "@mantine/core";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { components } from "../../api/schema";
import { sentenceCase } from "../../lib/text";

export type Kinds = components["schemas"]["HarmfulKindsOut"];

/**
 * For a genus such as Monstera: its species known to be harmful, each a link to its details.
 * What's known about them isn't known about the others, which is said too. A section of
 * `SafetyNotice`.
 */
export function HarmfulKinds({ to, kinds }: { to: "pets" | "people"; kinds: Kinds["to_pets"] }) {
  const { t } = useTranslation();
  return (
    <Stack gap={4}>
      <Text size="sm" fw={700} c="var(--alert-color)">
        {to === "pets" ? t("toxicity.somePets") : t("toxicity.somePeople")}
      </Text>
      <Text size="sm">
        {kinds.map((kind, index) => (
          <Fragment key={kind.id}>
            {index > 0 && ", "}
            <Anchor
              component={Link}
              to={`/guide/species/${String(kind.id)}`}
              inherit
              td="underline"
              c="inherit"
            >
              {kind.common_name ? sentenceCase(kind.common_name) : kind.scientific_name}
            </Anchor>
          </Fragment>
        ))}
      </Text>
      <Text size="sm">{t("toxicity.otherKinds")}</Text>
    </Stack>
  );
}
