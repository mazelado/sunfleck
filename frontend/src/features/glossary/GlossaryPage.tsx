import { Container, Paper, Stack, Title } from "@mantine/core";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";

import { PageHeader } from "../../components/PageHeader";
import { GlossaryEntry } from "./GlossaryEntry";
import { GLOSSARY_TERMS } from "./terms";

/** Every glossary entry, by name in the reader's language. `#term` opens at that entry. */
export function GlossaryPage() {
  const { t, i18n } = useTranslation();
  const { hash } = useLocation();
  const entries = GLOSSARY_TERMS.map((term) => ({
    term,
    name: t(`glossary.terms.${term}.name`),
  })).sort((a, b) => a.name.localeCompare(b.name, i18n.language));

  useEffect(() => {
    if (hash) {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    }
  }, [hash]);

  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={t("glossary.title")}
          subtitle={t("glossary.intro")}
          back={{ to: "/guide", label: t("guide.title") }}
        />
        {entries.map(({ term, name }) => (
          <Paper key={term} id={term} withBorder radius="lg" p="lg">
            <Stack gap="xs" align="flex-start">
              <Title order={2} fz="h5">
                {name}
              </Title>
              <GlossaryEntry term={term} />
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Container>
  );
}
