import { Anchor, Paper, SimpleGrid, Stack, Title } from "@mantine/core";
import { Link } from "react-router";

import type { components } from "../../api/schema";
import { SpeciesName } from "./SpeciesName";

interface KindLinksProps {
  title: string;
  kinds: components["schemas"]["KindOut"][];
}

/** Plants by their common and scientific names, each a link to its page; nothing without any. */
export function KindLinks({ title, kinds }: KindLinksProps) {
  if (kinds.length === 0) return null;
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="xs">
        <Title order={2} fz="h5">
          {title}
        </Title>
        <SimpleGrid
          component="ul"
          role="list"
          cols={2}
          spacing="md"
          verticalSpacing={0}
          m={0}
          p={0}
          style={{ listStyle: "none" }}
        >
          {kinds.map((kind) => (
            <li key={kind.id}>
              <Anchor
                component={Link}
                to={`/guide/species/${String(kind.id)}`}
                display="block"
                py="xs"
              >
                <SpeciesName species={kind} size="sm" />
              </Anchor>
            </li>
          ))}
        </SimpleGrid>
      </Stack>
    </Paper>
  );
}
