import { Group, Stack, Text, ThemeIcon } from "@mantine/core";
import { IconCalendarHeart, IconDropletHeart, IconSeedling } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { Milestone } from "../../api/milestones";
import { formatDate } from "../plants/dates";
import { useMilestoneWords } from "./milestoneWords";

const ICONS = { year: IconCalendarHeart, took: IconSeedling, learned: IconDropletHeart };

/** One milestone: what it is, a line about it, and its day. */
export function MilestoneItem({ milestone }: { milestone: Milestone }) {
  const { i18n } = useTranslation();
  const words = useMilestoneWords();
  const { title, line } = words(milestone);
  const Icon = ICONS[milestone.kind];
  return (
    <Group gap="sm" align="flex-start" wrap="nowrap" component="li">
      <ThemeIcon variant="light" radius="xl" aria-hidden>
        <Icon size={18} />
      </ThemeIcon>
      <Stack gap={0}>
        <Text fw={600}>{title}</Text>
        {line && <Text size="sm">{line}</Text>}
        <Text size="sm" c="dimmed">
          {formatDate(milestone.reached_on, i18n.language)}
        </Text>
      </Stack>
    </Group>
  );
}
