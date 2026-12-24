import { Box } from "@mantine/core";

import type { Site } from "../../api/places";
import { LocationRow } from "./LocationRow";

/** The rooms and spots in a place, each opening its page. */
export function RoomList({ site }: { site: Site }) {
  if (site.locations.length === 0) {
    return null;
  }
  return (
    <Box component="ul" role="list" m={0} p={0} style={{ listStyle: "none" }}>
      {site.locations.map((location) => (
        <li key={location.id}>
          <LocationRow siteId={site.id} location={location} />
        </li>
      ))}
    </Box>
  );
}
