import { Alert, Stack, Text } from "@mantine/core";
import { IconAlertTriangle, IconHelpCircle } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { EarlyWarning } from "../../api/today";
import { WhyToggle } from "../care/WhyToggle";
import { WarningNote } from "./WarningNote";

/**
 * The warnings of one kind from patterns in plants' care. One plant's is shown in full; for
 * several, one note names them, and opens to each one's own, so they don't fill the page.
 */
export function PatternWarnings({
  kind,
  warnings,
}: {
  kind: "drying_out" | "still_here";
  warnings: EarlyWarning[];
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const notes = warnings.map((warning) => <WarningNote key={warning.plant.id} warning={warning} />);
  if (warnings.length < 2) return notes;
  const dryingOut = kind === "drying_out";
  const count = warnings.length;
  return (
    <>
      <Alert
        variant="light"
        color={dryingOut ? "yellow" : "gray"}
        icon={dryingOut ? <IconAlertTriangle /> : <IconHelpCircle />}
      >
        <Stack gap={4} align="flex-start">
          <Text size="sm" fw={500}>
            {dryingOut
              ? t("warnings.dryingOut.several", { count })
              : t("warnings.stillHere.several", { count })}
          </Text>
          <Text size="sm" lineClamp={2}>
            {new Intl.ListFormat(i18n.language).format(
              warnings.map((warning) => warning.plant.nickname),
            )}
          </Text>
          <WhyToggle
            shown={open}
            onToggle={setOpen}
            label={open ? t("warnings.showFewer") : t("warnings.showAll", { count })}
          />
        </Stack>
      </Alert>
      {open && notes}
    </>
  );
}
