import { List, Paper, Stack, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

/** A few tips for leaving plants, from the Tulip content review (docs/). */
export function AwayTips({ waterFirst }: { waterFirst: boolean }) {
  const { t } = useTranslation();
  return (
    <Paper withBorder radius="lg" p="lg" component="section" aria-labelledby="away-tips">
      <Stack gap="sm">
        <Title order={2} fz="h4" id="away-tips">
          {t("away.tips.title")}
        </Title>
        <List size="sm" spacing={4}>
          {waterFirst && <List.Item>{t("away.tips.waterWell")}</List.Item>}
          <List.Item>{t("away.tips.outOfSun")}</List.Item>
          <List.Item>{t("away.tips.someone")}</List.Item>
        </List>
      </Stack>
    </Paper>
  );
}
