import { useCareInQueue } from "../../api/careQueue";
import { usePlantsByLocation } from "../../api/plants";
import { useToday } from "../../api/today";
import { type Urgency, urgency } from "../care/urgency";
import { queuedFor } from "../today/queuedFor";

export interface RoomPlants {
  count: number;
  photos: string[];
  /** How many of them need care today, and how pressing the most pressing is. */
  needCare: number;
  urgency: Urgency;
}

const NONE: RoomPlants = { count: 0, photos: [], needCare: 0, urgency: "later" };

/** What's in each room: its plants, and how many need care, as Today counts them. Gives a
 * function from a location's id, or undefined while it's loading or if it couldn't be. */
export function useRoomPlants(): ((locationId: number) => RoomPlants) | undefined {
  const rooms = usePlantsByLocation().data;
  const tasks = useToday().data?.tasks ?? [];
  const queue = useCareInQueue();
  if (!rooms) {
    return undefined;
  }
  const due = tasks.filter((task) => task.days_until <= 0 && !queuedFor(queue, task));
  return (locationId) => {
    const room = rooms.find((found) => found.location_id === locationId);
    if (!room) {
      return NONE;
    }
    const here = due.filter((task) => task.plant.location?.id === locationId);
    return {
      count: room.count,
      photos: room.cover_thumbnail_urls,
      needCare: new Set(here.map((task) => task.plant.id)).size,
      urgency: urgency(Math.min(1, ...here.map((task) => task.days_until))),
    };
  };
}
