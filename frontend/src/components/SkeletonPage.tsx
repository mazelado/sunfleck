import { Skeleton, Stack } from "@mantine/core";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

/**
 * A page's shape while it loads, in place of a spinner, so the page doesn't jump when it
 * arrives. Announced once as "Loading…"; the shapes themselves are hidden from screen readers.
 */
export function SkeletonPage({
  header,
  children,
}: {
  /** The page's real header, when what it says is known already. */
  header?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const shapes = (
    <Stack gap="lg" role="status" aria-label={t("common.loading")} aria-busy>
      {/* The title. */}
      {!header && <Skeleton h={36} w="45%" radius="md" aria-hidden />}
      <div aria-hidden>{children}</div>
    </Stack>
  );
  return header ? (
    <Stack gap="lg">
      {header}
      {shapes}
    </Stack>
  ) : (
    shapes
  );
}
