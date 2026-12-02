import { Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { SitterLinkForm } from "../settings/SitterLinkForm";

interface AwaySitterProps {
  from: string;
  to: string;
}

/** For Admins, when some plants need someone: a plant sitter link for these days. */
export function AwaySitter({ from, to }: AwaySitterProps) {
  const { t } = useTranslation();
  return (
    <Paper withBorder radius="lg" p="lg" component="section" aria-labelledby="away-sitter">
      <Stack gap="sm">
        <Title order={2} fz="h4" id="away-sitter">
          {t("away.sitter.title")}
        </Title>
        <Text size="sm">{t("away.sitter.intro")}</Text>
        {/* A new form when the days change, so it starts from them. */}
        <SitterLinkForm key={`${from}/${to}`} startsOn={from} endsOn={to} />
      </Stack>
    </Paper>
  );
}
