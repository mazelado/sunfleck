import { Alert, Group, Stack, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { WhyToggle } from "../care/WhyToggle";
import { type Harm, HarmToPeopleDetails } from "./HarmToPeople";
import { type Toxicity, ToxicityDetails } from "./Toxicity";

/**
 * What's known about a plant's harm to pets and to people, in one alert: orange, or red when
 * it's seriously harmful to people if eaten. With `showUnknown`, says what isn't known, which
 * isn't the same as safe, below it. With `brief`, the notes and sources open on a tap: what's
 * harmful, to whom, and the warning about skin always show.
 */
export function SafetyNotice({
  toxicity,
  harm,
  showUnknown = false,
  brief = false,
}: {
  toxicity: Toxicity | null | undefined;
  harm: Harm | null | undefined;
  showUnknown?: boolean;
  brief?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(!brief);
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
          <Stack gap={open ? "md" : "xs"}>
            {toxicity && <ToxicityDetails toxicity={toxicity} brief={!open} />}
            {harm && <HarmToPeopleDetails harm={harm} brief={!open} />}
            {brief && (
              <Group>
                <WhyToggle shown={open} onToggle={setOpen} label={t("toxicity.details")} />
              </Group>
            )}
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
