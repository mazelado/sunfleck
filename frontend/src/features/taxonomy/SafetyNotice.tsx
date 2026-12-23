import { Alert, Stack, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import { type Harm, HarmToPeopleDetails } from "./HarmToPeople";
import { type Toxicity, ToxicityDetails } from "./Toxicity";

/**
 * What's known about a plant's harm to pets and to people, in one alert: orange, or red when
 * it's seriously harmful to people if eaten. With `showUnknown`, says what isn't known, which
 * isn't the same as safe, below it.
 */
export function SafetyNotice({
  toxicity,
  harm,
  showUnknown = false,
}: {
  toxicity: Toxicity | null | undefined;
  harm: Harm | null | undefined;
  showUnknown?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      {(toxicity || harm) && (
        <Alert
          // Always there, not news: an alert would interrupt a screen reader on every visit.
          role="note"
          variant="light"
          color={harm?.if_eaten === "high" ? "red" : "orange"}
          icon={<IconAlertTriangle />}
        >
          <Stack gap="md">
            {toxicity && <ToxicityDetails toxicity={toxicity} />}
            {harm && <HarmToPeopleDetails harm={harm} />}
          </Stack>
        </Alert>
      )}
      {showUnknown && !toxicity && (
        <Text size="sm" c="dimmed">
          {t("toxicity.unknown")}
        </Text>
      )}
      {showUnknown && !harm && (
        <Text size="sm" c="dimmed">
          {t("toxicity.people.unknown")}
        </Text>
      )}
    </>
  );
}
