import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { formatDateAndTime, relativeDay } from "../../lib/relativeTime";

/** When something in a plant's history happened ("2 days ago"), the full time on hover. */
export function TimelineWhen({ at }: { at: string }) {
  const { i18n } = useTranslation();
  return (
    <Text size="xs" c="dimmed" title={formatDateAndTime(at, i18n.language)}>
      {relativeDay(at, i18n.language)}
    </Text>
  );
}
