import { Box, Group, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconChevronRight } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

interface RowLinkProps {
  to: string;
  /** Shown before the text, such as an icon or a photo. */
  leading?: ReactNode;
  title: ReactNode;
  /** A dimmed line under the title. */
  description?: ReactNode;
  /** Beside the title, such as a status badge. */
  badge?: ReactNode;
  /** At the end, or below the text where there's no room for both, such as photos. */
  aside?: ReactNode;
}

/**
 * A row in a card that opens a page: the whole row is the target, at least 56px tall, with a
 * chevron at the end. Its accessible name is its text, which wraps rather than being cut off.
 */
export function RowLink({ to, leading, title, description, badge, aside }: RowLinkProps) {
  return (
    <UnstyledButton component={Link} to={to} className="sunfleck-row-link">
      <Group gap="sm" wrap="nowrap" miw={0} style={{ flex: 1 }}>
        {leading && <Box style={{ flexShrink: 0 }}>{leading}</Box>}
        <Group gap="xs" justify="space-between" miw={0} style={{ flex: 1 }}>
          <Stack gap={0} miw={0} style={{ flex: "1 1 11rem" }}>
            <Group gap="xs">
              <Text fw={500} maw="100%" style={{ overflowWrap: "break-word" }}>
                {title}
              </Text>
              {badge}
            </Group>
            {description && (
              <Text component="div" size="sm" c="dimmed" style={{ overflowWrap: "break-word" }}>
                {description}
              </Text>
            )}
          </Stack>
          {aside}
        </Group>
      </Group>
      <IconChevronRight
        size={18}
        aria-hidden
        color="var(--mantine-color-dimmed)"
        style={{ flexShrink: 0 }}
      />
    </UnstyledButton>
  );
}
