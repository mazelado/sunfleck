import { SimpleGrid } from "@mantine/core";
import type { ReactNode } from "react";

/** A grid of tiles, read out as a list: each child is an `<li>`. */
export function TileGrid({ children }: { children: ReactNode }) {
  return (
    <SimpleGrid
      component="ul"
      role="list"
      cols={{ base: 2, sm: 3, md: 4 }}
      spacing="sm"
      m={0}
      p={0}
      style={{ listStyle: "none" }}
    >
      {children}
    </SimpleGrid>
  );
}
