import { Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useFindings } from "../../api/findings";
import type { Plant } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useCanEdit } from "../../lib/useCanEdit";
import { useUnits } from "../../lib/useUnits";
import { WhyToggle } from "../care/WhyToggle";
import { LOOKED_AFTER } from "../plants/lookedAfter";
import { FindingItem } from "./FindingItem";
import { findingWords, LIGHT_FINDINGS } from "./findingText";
import { NoLongerItem } from "./NoLongerItem";

// With fewer soil answers than this, "nothing to change" means "not enough answers yet".
const ENOUGH_ANSWERS = 5;

/**
 * What the plant's data shows: each finding with what to try, the numbers one tap away. Only
 * for Gardeners and Admins, who can act on it, and only for a plant that's looked after.
 */
export function FindingsCard({ plant }: { plant: Plant }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const shown = useCanEdit() && LOOKED_AFTER.has(plant.status);
  const findings = useFindings(plant.id, shown);
  const [numbers, setNumbers] = useState(false);
  if (!shown || findings.isPending) {
    return null;
  }
  const context = { t, plantName: plant.nickname, units, locale: i18n.language };
  const found = findings.data?.findings ?? [];
  const all = found.filter((finding) => !LIGHT_FINDINGS.has(finding.code));
  // Only its light has something to change: the Light card says so, and "nothing to change" here
  // would say the opposite.
  if (found.length > 0 && all.length === 0) {
    return null;
  }
  const noLonger = all.filter((finding) => !finding.still_true);
  const items = all.flatMap((finding) => {
    if (!finding.still_true) return [];
    const words = findingWords(finding, context);
    return words ? [{ finding, words }] : [];
  });
  const enough = (findings.data?.soil_answers ?? 0) >= ENOUGH_ANSWERS;

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="md">
        <Group justify="space-between" wrap="nowrap">
          <Title order={2} fz="h4">
            {t("findings.title")}
          </Title>
          {items.length > 0 && (
            <WhyToggle shown={numbers} onToggle={setNumbers} label={t("findings.showNumbers")} />
          )}
        </Group>
        <ErrorAlert error={findings.error} />
        {findings.data && items.length === 0 && noLonger.length === 0 && (
          <Text size="sm" c="dimmed">
            {enough ? t("findings.nothingToChange") : t("findings.notEnoughAnswers")}
          </Text>
        )}
        {items.map(({ finding, words }) => (
          <FindingItem
            key={finding.code}
            finding={finding}
            words={words}
            plantId={plant.id}
            numbers={numbers}
          />
        ))}
        {noLonger.map((finding) => (
          <NoLongerItem key={finding.code} finding={finding} />
        ))}
      </Stack>
    </Paper>
  );
}
