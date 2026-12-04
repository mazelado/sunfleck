import { Anchor, CloseButton, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useMe } from "../../api/accounts";
import { useMilestones } from "../../api/milestones";
import { milestoneKey, readClosed, writeClosed } from "./closedMilestones";
import { useMilestoneWords } from "./milestoneWords";

// Milestones stay on Today for a week, and at most this many are named.
const DAYS = 7;
const NAMED = 3;

/** This week's milestones, quietly, each linking to its plant. Closed for good on this device;
 * never a reason to do anything. */
export function MilestonesNote() {
  const { t } = useTranslation();
  const words = useMilestoneWords();
  const shown = useMe().data?.milestones === true;
  const query = useMilestones(DAYS, shown);
  const [closed, setClosed] = useState(readClosed);
  const items = query.data?.items ?? [];
  const open = items.filter((milestone) => !closed.includes(milestoneKey(milestone)));
  if (!shown || open.length === 0) return null;

  const close = () => {
    const keys = items.map(milestoneKey);
    writeClosed(keys);
    setClosed(keys);
  };
  const more = open.length - NAMED;
  return (
    <Paper withBorder radius="lg" p="md" component="section" aria-labelledby="milestones-note">
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <Title order={2} fz="h4" id="milestones-note">
            {t("milestones.thisWeek")}
          </Title>
          <CloseButton aria-label={t("milestones.close")} onClick={close} />
        </Group>
        <Stack gap={4} component="ul" m={0} p={0} style={{ listStyle: "none" }}>
          {open.slice(0, NAMED).map((milestone) => (
            <Text key={milestoneKey(milestone)} component="li">
              <Anchor component={Link} to={`/plants/${String(milestone.plant_id)}`} inherit>
                {words(milestone).title}
              </Anchor>
            </Text>
          ))}
        </Stack>
        {more > 0 && (
          <Anchor component={Link} to="/plants/looking-back" size="sm">
            {t("milestones.more", { count: more })}
          </Anchor>
        )}
      </Stack>
    </Paper>
  );
}
