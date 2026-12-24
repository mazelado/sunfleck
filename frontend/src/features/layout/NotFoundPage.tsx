import { Button, Container, Group, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { PageHeader } from "../../components/PageHeader";

/** An address that isn't a page: an old link, or a typing mistake. */
export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <Container size="reading" px={0}>
      <Stack gap="md">
        <PageHeader title={t("notFound.title")} />
        <Text>{t("notFound.help")}</Text>
        <Group>
          <Button component={Link} to="/">
            {t("notFound.home")}
          </Button>
        </Group>
      </Stack>
    </Container>
  );
}
