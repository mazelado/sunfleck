import { Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Task } from "../../api/today";
import { WhyToggle } from "../care/WhyToggle";
import { groupBy } from "./grouping";
import { TaskList } from "./TaskList";

// More care than this is folded away: with many plants, a week of it is a very long page.
const SHOWN = 5;

/** Care due in the next days, by day, in one card. */
export function ComingUp({ tasks, canEdit }: { tasks: Task[]; canEdit: boolean }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const long = tasks.length > SHOWN;
  const byDay = groupBy(open ? tasks : tasks.slice(0, SHOWN), (task) => task.due_on);
  return (
    <Stack gap="sm">
      <Title order={2} fz="h4">
        {t("today.comingUp")}
      </Title>
      {tasks.length === 0 ? (
        <Text c="dimmed">{t("today.nothingComingUp")}</Text>
      ) : (
        <Paper withBorder radius="lg" p="md">
          <Stack gap="lg">
            {[...byDay].map(([day, group]) => (
              <Stack key={day} gap="sm">
                <Title order={3} className="sunfleck-card-label">
                  {group[0]?.days_until === 1
                    ? t("today.tomorrow")
                    : new Intl.DateTimeFormat(i18n.language, {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                      }).format(new Date(`${day}T12:00:00`))}
                </Title>
                <TaskList tasks={group} canEdit={canEdit} />
              </Stack>
            ))}
            {long && (
              <Group>
                <WhyToggle
                  shown={open}
                  onToggle={setOpen}
                  label={
                    open ? t("warnings.showFewer") : t("warnings.showAll", { count: tasks.length })
                  }
                />
              </Group>
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
