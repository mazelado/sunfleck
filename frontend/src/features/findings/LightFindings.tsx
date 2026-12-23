import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type FindingResponseInput, useFindings } from "../../api/findings";
import type { Plant } from "../../api/plants";
import { useCanEdit } from "../../lib/useCanEdit";
import { LOOKED_AFTER } from "../plants/lookedAfter";
import { FindingActions } from "./FindingActions";
import { findingTitle, LIGHT_FINDINGS } from "./findingText";
import { NoLongerItem } from "./NoLongerItem";
import { triedLines } from "./triedText";

/**
 * In the Light card, which already says what's wrong and what to do: when that was tried, and
 * the buttons to say so or put it aside. As with the other findings, only for Gardeners and
 * Admins, on a plant that's looked after.
 */
export function LightFindings({ plant }: { plant: Plant }) {
  const { t, i18n } = useTranslation();
  const shown = useCanEdit() && LOOKED_AFTER.has(plant.status);
  const findings = useFindings(plant.id, shown).data?.findings ?? [];
  if (!shown) return null;
  return findings
    .filter((finding) => LIGHT_FINDINGS.has(finding.code))
    .map((finding) =>
      finding.still_true ? (
        <Stack key={finding.code} gap={4}>
          {finding.tried &&
            triedLines(finding.tried, t, i18n.language).map((line) => (
              <Text key={line} size="sm" c="dimmed">
                {line}
              </Text>
            ))}
          <FindingActions
            plantId={plant.id}
            code={finding.code as FindingResponseInput["code"]}
            title={findingTitle(finding.code, t) ?? ""}
          />
        </Stack>
      ) : (
        <NoLongerItem key={finding.code} finding={finding} />
      ),
    );
}
