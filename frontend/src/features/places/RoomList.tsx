import { Box } from "@mantine/core";

import type { Site } from "../../api/places";
import { LocationRow } from "./LocationRow";
import { useRoomPlants } from "./useRoomPlants";

/** The rooms and spots in a place, each opening its page: those with plants first. */
export function RoomList({ site }: { site: Site }) {
  const plantsIn = useRoomPlants();
  if (site.locations.length === 0) {
    return null;
  }
  const empty = (id: number) => Number(plantsIn?.(id).count === 0);
  const rooms = [...site.locations].sort((a, b) => empty(a.id) - empty(b.id));
  return (
    <Box component="ul" role="list" m={0} p={0} style={{ listStyle: "none" }}>
      {rooms.map((location) => (
        <li key={location.id}>
          <LocationRow siteId={site.id} location={location} plants={plantsIn?.(location.id)} />
        </li>
      ))}
    </Box>
  );
}
