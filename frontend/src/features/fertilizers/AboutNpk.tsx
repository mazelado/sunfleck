import { List, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

/**
 * What N, P and K are for, the same for everyone (after the RHS's advice on fertilisers).
 * Sunfleck records a fertilizer's ratio and explains it, but doesn't recommend one for a plant.
 */
export function AboutNpk() {
  const { t } = useTranslation();
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="xs">
        <Title order={2} fz="h4">
          {t("fertilizers.about.title")}
        </Title>
        <Text size="sm">{t("fertilizers.about.intro")}</Text>
        <List size="sm" spacing={4}>
          <List.Item>{t("fertilizers.about.nitrogen")}</List.Item>
          <List.Item>{t("fertilizers.about.phosphorus")}</List.Item>
          <List.Item>{t("fertilizers.about.potassium")}</List.Item>
        </List>
        <Text size="sm">{t("fertilizers.about.advice")}</Text>
        <Text size="xs" c="dimmed">
          {t("fertilizers.about.source")}
        </Text>
      </Stack>
    </Paper>
  );
}
