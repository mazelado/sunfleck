import { Anchor, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { GLOSSARY_SOURCES, type GlossaryTerm } from "./terms";

interface GlossaryEntryProps {
  term: GlossaryTerm;
}

/** A term's explanation and where it was checked, as the glossary page and popovers show it. */
export function GlossaryEntry({ term }: GlossaryEntryProps) {
  const { t } = useTranslation();
  const source = GLOSSARY_SOURCES[term];
  return (
    <>
      <Text size="sm">{t(`glossary.terms.${term}.text`)}</Text>
      {source ? (
        <Anchor href={source.url} target="_blank" rel="noreferrer" size="xs">
          {t("glossary.source", { name: source.name })}
        </Anchor>
      ) : (
        <Text size="xs" c="dimmed">
          {t("glossary.howSunfleckWorks")}
        </Text>
      )}
    </>
  );
}
