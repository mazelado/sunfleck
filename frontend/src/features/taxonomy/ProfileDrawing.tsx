import { Center } from "@mantine/core";

import { profileLook } from "./profileLook";

// Files of their own rather than part of the page's code, so only the ones in view load.
const DRAWINGS = import.meta.glob<string>("./drawings/*.svg", {
  eager: true,
  query: "?no-inline",
  import: "default",
});

/** A drawing of a care profile's kind of plant, on a pale green panel. Decoration only. */
export function ProfileDrawing({ profile }: { profile: string }) {
  return (
    <Center h="100%" bg="var(--mantine-color-leaf-light)" py="xs">
      <img
        src={DRAWINGS[`./drawings/${profileLook(profile).drawing}.svg`]}
        alt=""
        loading="lazy"
        width={120}
        height={112}
      />
    </Center>
  );
}
