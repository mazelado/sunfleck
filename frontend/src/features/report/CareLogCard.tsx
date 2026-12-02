import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { IconDownload } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import { CARE_LOG_CSV_URL } from "../../api/report";

/** The whole care log as a spreadsheet, for making your own graphs. Not a backup. */
export function CareLogCard() {
  const { t } = useTranslation();
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("report.careLog.title")}
        </Title>
        <Text size="sm">{t("report.careLog.intro")}</Text>
        <Group>
          <Button
            component="a"
            href={CARE_LOG_CSV_URL}
            download
            variant="default"
            leftSection={<IconDownload size={16} />}
          >
            {t("report.careLog.download")}
          </Button>
        </Group>
        <Text size="sm" c="dimmed">
          {t("report.careLog.notBackup")}
        </Text>
      </Stack>
    </Paper>
  );
}
