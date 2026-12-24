import { useCareInQueue } from "../../api/careQueue";
import type { Task } from "../../api/today";
import { queuedFor } from "./queuedFor";
import { TaskRow } from "./TaskRow";

/** Care, one row each, as a list. */
export function TaskList({ tasks, canEdit }: { tasks: Task[]; canEdit: boolean }) {
  const queue = useCareInQueue();
  return (
    // The role: Safari doesn't read a list without bullets as one.
    <ul className="sunfleck-task-list" role="list">
      {tasks.map((task) => (
        <TaskRow
          key={task.schedule_id}
          task={task}
          canEdit={canEdit}
          queued={queuedFor(queue, task)}
        />
      ))}
    </ul>
  );
}
