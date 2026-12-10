import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Finding } from "../../api/findings";
import { findingTitle } from "./findingText";
import { triedLines } from "./triedText";

/** A finding that was tried and no longer shows: what was tried, and the answers since. */
export function NoLongerItem({ finding }: { finding: Finding }) {
  const { t, i18n } = useTranslation();
  const title = findingTitle(finding.code, t);
  if (!title || !finding.tried) return null;
  return (
    <Stack gap={4}>
      <Text fw={600} c="teal">
        {t("findings.tried.noLonger", { finding: title })}
      </Text>
      {triedLines(finding.tried, t, i18n.language).map((line) => (
        <Text key={line} size="sm">
          {line}
        </Text>
      ))}
    </Stack>
  );
}
