import { Button, Paper, Stack, Title } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useMe } from "../../api/accounts";
import { useMilestones } from "../../api/milestones";
import { milestoneKey } from "../milestones/closedMilestones";
import { MilestoneItem } from "../milestones/MilestoneItem";

// The last 12 months, as on the rest of the page; the newest few first, then all on request.
const DAYS = 365;
const FIRST = 10;

/** The milestones the household's plants reached in the last 12 months, newest first. Nothing
 * when there are none, or for someone who turned them off. */
export function MilestonesCard() {
  const { t } = useTranslation();
  const shown = useMe().data?.milestones === true;
  const query = useMilestones(DAYS, shown);
  const [all, setAll] = useState(false);
  const items = query.data?.items ?? [];
  if (!shown || items.length === 0) return null;
  return (
    <Paper withBorder radius="lg" p="lg" component="section" aria-labelledby="report-milestones">
      <Stack gap="sm">
        <Title order={2} fz="h4" id="report-milestones">
          {t("report.milestones")}
        </Title>
        <Stack gap="sm" component="ul" m={0} p={0} style={{ listStyle: "none" }}>
          {(all ? items : items.slice(0, FIRST)).map((milestone) => (
            <MilestoneItem key={milestoneKey(milestone)} milestone={milestone} linked />
          ))}
        </Stack>
        {!all && items.length > FIRST && (
          <Button
            variant="subtle"
            size="compact-sm"
            onClick={() => {
              setAll(true);
            }}
            style={{ alignSelf: "flex-start" }}
          >
            {t("report.allMilestones", { count: items.length })}
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
