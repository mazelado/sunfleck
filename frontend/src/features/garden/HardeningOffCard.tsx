import { Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useHardeningOff } from "../../api/garden";
import { useCanEdit } from "../../lib/useCanEdit";
import { HardeningStep } from "./HardeningStep";

/** On Today: the seedlings to start hardening off, and today's step for those that have. */
export function HardeningOffCard() {
  const { t } = useTranslation();
  const canEdit = useCanEdit();
  const items = useHardeningOff().data ?? [];
  if (items.length === 0) {
    return null;
  }
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("hardening.title")}
        </Title>
        <Text size="xs" c="dimmed">
          {t("hardening.intro")}
        </Text>
        {items.map((item) => (
          <HardeningStep key={item.plant_id} item={item} canEdit={canEdit} linked />
        ))}
      </Stack>
    </Paper>
  );
}
