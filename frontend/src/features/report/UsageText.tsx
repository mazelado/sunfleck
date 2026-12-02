import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Usage } from "../../api/schedules";
import { useUnits } from "../../lib/useUnits";
import { describeUsage } from "./usageWords";

/** What was used in the last 12 months, in words; nothing when nothing was. */
export function UsageText({ usage }: { usage: Usage }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const lines = describeUsage(usage, t, units, i18n.language);
  if (lines.length === 0) {
    return null;
  }
  return <Text size="sm">{lines.join(" ")}</Text>;
}
