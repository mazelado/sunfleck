import { Button, Group, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { ErrorAlert } from "./ErrorAlert";

interface LoadErrorProps {
  /** The query that failed. */
  query: { error: unknown; isFetching: boolean; refetch: () => Promise<unknown> };
}

/** Why something couldn't be loaded, with a button to try again; nothing when it could. */
export function LoadError({ query }: LoadErrorProps) {
  const { t } = useTranslation();
  if (!query.error) return null;
  return (
    <Stack gap="md">
      <ErrorAlert error={query.error} />
      <Group>
        <Button loading={query.isFetching} onClick={() => void query.refetch()}>
          {t("unreachable.retry")}
        </Button>
      </Group>
    </Stack>
  );
}
