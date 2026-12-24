import { Anchor, Container, Group, Paper, Stack, Title } from "@mantine/core";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";

import { PageHeader } from "../../components/PageHeader";
import { GlossaryEntry } from "./GlossaryEntry";
import { guideAddress } from "../taxonomy/guideAddress";
import { GLOSSARY_TERMS, glossaryPath } from "./terms";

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
          back={{ to: guideAddress(), label: t("guide.title") }}
        />
        <Group component="nav" aria-label={t("glossary.jumpTo")} gap="md">
          {entries.map(({ term, name }) => (
            <Anchor
              key={term}
              component={Link}
              to={glossaryPath(term)}
              className="sunfleck-text-button"
            >
              {name}
            </Anchor>
          ))}
        </Group>
        {entries.map(({ term, name }) => (
          <Paper
            key={term}
            id={term}
            withBorder
            radius="lg"
            p="lg"
            className="sunfleck-below-header"
          >
            <Stack gap="xs" align="flex-start">
              <Title order={2} fz="h4" data-name>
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
