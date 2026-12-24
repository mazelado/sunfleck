import { Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { useSites } from "../../api/places";
import { LoadError } from "../../components/LoadError";
import { PageHeader } from "../../components/PageHeader";

/** Instead of a place's or a room's page: why it isn't there, and a way on. */
export function PlaceNotFound({
  query,
  title,
}: {
  query: Pick<ReturnType<typeof useSites>, "error" | "isFetching" | "refetch">;
  /** What to say when the places loaded, and this wasn't among them. */
  title: string;
}) {
  const { t } = useTranslation();
  return (
    <Stack gap="lg">
      <PageHeader
        title={query.error ? t("places.title") : title}
        back={{ to: "/places", label: t("places.title") }}
      />
      {query.error ? <LoadError query={query} /> : <Text>{t("places.gone")}</Text>}
    </Stack>
  );
}
