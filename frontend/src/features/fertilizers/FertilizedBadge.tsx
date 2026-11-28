import { Badge } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { CareEvent } from "../../api/care";

/** On logged fertilizing, what was used: "Tomato feed, half strength". */
export function FertilizedBadge({ event }: { event: CareEvent }) {
  const { t } = useTranslation();
  const name = event.fertilizer?.name;
  const { strength } = event;
  if (!name && !strength) {
    return null;
  }
  return (
    <Badge size="sm" variant="light" color="green" tt="none">
      {name && strength
        ? t("fertilizers.withStrength", {
            name,
            strength: t(`fertilizers.strengthsAfterName.${strength}`),
          })
        : (name ?? (strength && t(`fertilizers.strengths.${strength}`)))}
    </Badge>
  );
}
