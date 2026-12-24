import type { CareInQueue } from "../../api/careQueue";
import type { Task } from "../../api/today";

/** A task's care, when it's logged and not sent yet. */
export function queuedFor(queue: CareInQueue[], task: Task): CareInQueue | undefined {
  return queue.find(
    (care) => care.careTypeId === task.care_type.id && care.plantIds.includes(task.plant.id),
  );
}
