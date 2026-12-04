import { Anchor, Group, Stack, Text, ThemeIcon } from "@mantine/core";
import {
  IconBasket,
  IconCalendarHeart,
  IconDropletHeart,
  IconFlower,
  IconSeedling,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Milestone } from "../../api/milestones";
import { formatDate } from "../plants/dates";
import { useMilestoneWords } from "./milestoneWords";

const ICONS = {
  year: IconCalendarHeart,
  took: IconSeedling,
  learned: IconDropletHeart,
  flowered: IconFlower,
  flowered_again: IconFlower,
  harvest: IconBasket,
};

/** One milestone: what it is (a link to its plant, if `linked`), a line about it, and its day. */
export function MilestoneItem({
  milestone,
  linked = false,
}: {
  milestone: Milestone;
  linked?: boolean;
}) {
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
        <Text fw={600}>
          {linked ? (
            <Anchor component={Link} to={`/plants/${String(milestone.plant_id)}`} inherit>
              {title}
            </Anchor>
          ) : (
            title
          )}
        </Text>
        {line && <Text size="sm">{line}</Text>}
        <Text size="sm" c="dimmed">
          {formatDate(milestone.reached_on, i18n.language)}
        </Text>
      </Stack>
    </Group>
  );
}
