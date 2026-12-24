import { Group, Paper, Stack, Title } from "@mantine/core";

import { useCareInQueue } from "../../api/careQueue";
import type { Task } from "../../api/today";
import { DoAllButton } from "./DoAllButton";
import { groupBy } from "./grouping";
import { queuedFor } from "./queuedFor";
import { TaskRow } from "./TaskRow";

export interface TaskGroupProps {
  title: string;
  tasks: Task[];
  canEdit: boolean;
  /** Offer doing the same care for every plant in the group at once. */
  bulk: boolean;
  /** The room or spot the group is in, named on its "all at once" button. */
  place?: string;
}

/** Care due in one room (or on one day), with doing the same for all of them at once. */
export function TaskGroup({ title, tasks, canEdit, bulk, place }: TaskGroupProps) {
  const queue = useCareInQueue();
  const queued = (task: Task) => queuedFor(queue, task);
  // Care logged and not sent yet isn't offered again "all at once".
  const byCare = groupBy(
    tasks.filter((task) => !queued(task)),
    (task) => String(task.care_type.id),
  );
  const shared = bulk ? [...byCare.values()].filter((group) => group.length > 1) : [];
  // Everything in it done and being sent: the card folds away with its rows.
  const leaving = tasks.every((task) => queued(task)?.kept === false);
  return (
    <div className="sunfleck-task" data-leaving={leaving || undefined}>
      <Paper withBorder radius="lg" p="md">
        <Stack gap="sm">
          <Group justify="space-between" gap="xs">
            <Title order={3} className="sunfleck-card-label">
              {title}
            </Title>
            {shared.map((group) => (
              <DoAllButton key={group[0]?.care_type.id} tasks={group} place={place} />
            ))}
          </Group>
          {/* The role: Safari doesn't read a list without bullets as one. */}
          <ul className="sunfleck-task-list" role="list">
            {tasks.map((task) => (
              <TaskRow key={task.schedule_id} task={task} canEdit={canEdit} queued={queued(task)} />
            ))}
          </ul>
        </Stack>
      </Paper>
    </div>
  );
}
