import { Anchor, Popover, Stack, Text, UnstyledButton } from "@mantine/core";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { GlossaryEntry } from "./GlossaryEntry";
import { glossaryPath, type GlossaryTerm } from "./terms";

interface TermProps {
  term: GlossaryTerm;
  /** The words as they appear in the sentence; the term's name if left out. */
  children?: ReactNode;
  /** What the term means for this plant, e.g. "Monty's spot gets about 6 mol/m²/day." */
  example?: string;
}

/**
 * A word with a dotted underline that opens its glossary entry: a few sentences, an example
 * from the plant where there is one, the source, and a link to the whole glossary. It opens on
 * a tap or a click, never on hover, and closes with Escape (WCAG 1.4.13).
 */
export function Term({ term, children, example }: TermProps) {
  const { t } = useTranslation();
  const name = t(`glossary.terms.${term}.name`);
  return (
    <Popover width={300} position="bottom" withArrow shadow="md" trapFocus returnFocus>
      <Popover.Target>
        <UnstyledButton className="sunfleck-term">{children ?? name}</UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs" align="flex-start">
          <Text fw={600} size="sm">
            {name}
          </Text>
          <GlossaryEntry term={term} />
          {example && <Text size="sm">{t("glossary.example", { example })}</Text>}
          <Anchor component={Link} to={glossaryPath(term)} size="sm">
            {t("glossary.more")}
          </Anchor>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
