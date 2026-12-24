import { Container, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useKeptCare } from "../../api/keptCare";
import { PageHeader } from "../../components/PageHeader";
import { NotSentCard } from "./NotSentCard";

/** Care Sunfleck refused when it was finally sent, with why: send it again, or discard it. */
export function NotSentPage() {
  const { t } = useTranslation();
  const notSent = useKeptCare().filter((kept) => kept.notSent);
  return (
    <Container size="reading" px={0}>
      <Stack>
        <PageHeader title={t("notSent.title")} back={{ to: "/", label: t("today.title") }} />
        <Text c="dimmed">{notSent.length ? t("notSent.intro") : t("notSent.empty")}</Text>
        {notSent.map((kept) => (
          <NotSentCard key={kept.care.care.id} kept={kept} />
        ))}
      </Stack>
    </Container>
  );
}
