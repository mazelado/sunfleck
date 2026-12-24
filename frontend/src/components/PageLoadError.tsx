import { Stack } from "@mantine/core";
import type { ComponentProps } from "react";

import { LoadError } from "./LoadError";
import { PageHeader } from "./PageHeader";

/** Instead of a page that couldn't be loaded: its title and way back, why, and Try again. */
export function PageLoadError({
  title,
  back,
  query,
}: Pick<ComponentProps<typeof PageHeader>, "title" | "back"> & ComponentProps<typeof LoadError>) {
  return (
    <Stack gap="lg">
      <PageHeader title={title} back={back} />
      <LoadError query={query} />
    </Stack>
  );
}
