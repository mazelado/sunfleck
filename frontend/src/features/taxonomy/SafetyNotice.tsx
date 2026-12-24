import { Alert, Group, Stack, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { WhyToggle } from "../care/WhyToggle";
import { HarmfulKinds, type Kinds } from "./HarmfulKinds";
import { type Harm, HarmToPeopleDetails } from "./HarmToPeople";
import { type Toxicity, ToxicityDetails } from "./Toxicity";

/**
 * What's known about a plant's harm to pets and to people, in one alert: orange, or red when
 * it's seriously harmful to people if eaten. With `showUnknown`, says what isn't known, which
 * isn't the same as safe, below it; for a genus, `kinds` names its species that are known to be
 * harmful. With `brief`, the notes and sources open on a tap: what's
 * harmful, to whom, and the warning about skin always show.
 */
export function SafetyNotice({
  toxicity,
  harm,
  kinds,
  showUnknown = false,
  brief = false,
}: {
  toxicity: Toxicity | null | undefined;
  harm: Harm | null | undefined;
  kinds?: Kinds | null;
  showUnknown?: boolean;
  brief?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(!brief);
  const toPets = kinds?.to_pets ?? [];
  const toPeople = kinds?.to_people ?? [];
  return (
    <>
      {(toxicity || harm || kinds) && (
        <Alert
          // Always there, not news: an alert would interrupt a screen reader on every visit.
          role="note"
          variant="light"
          color={harm?.if_eaten === "high" ? "red" : "orange"}
          icon={<IconAlertTriangle />}
        >
          <Stack gap={open ? "md" : "xs"}>
            {toxicity && <ToxicityDetails toxicity={toxicity} brief={!open} />}
            {toPets.length > 0 && <HarmfulKinds to="pets" kinds={toPets} />}
            {harm && <HarmToPeopleDetails harm={harm} brief={!open} />}
            {toPeople.length > 0 && <HarmfulKinds to="people" kinds={toPeople} />}
            {brief && (toxicity || harm) && (
              <Group>
                <WhyToggle shown={open} onToggle={setOpen} label={t("toxicity.details")} />
              </Group>
            )}
          </Stack>
        </Alert>
      )}
      {showUnknown && !toxicity && toPets.length === 0 && (
        <Text size="sm" c="dimmed">
          {t("toxicity.unknown")}
        </Text>
      )}
      {showUnknown && !harm && toPeople.length === 0 && (
        <Text size="sm" c="dimmed">
          {t("toxicity.people.unknown")}
        </Text>
      )}
    </>
  );
}
