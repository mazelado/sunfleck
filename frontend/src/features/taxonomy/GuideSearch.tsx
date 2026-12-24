import { Badge, Group, Loader, Paper, Stack, Text, TextInput, UnstyledButton } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { IconSearch } from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type CareProfileSummary, MIN_SEARCH_LENGTH, useSpeciesSearch } from "../../api/taxonomy";
import { ErrorAlert } from "../../components/ErrorAlert";
import { searchProfiles } from "./searchProfiles";
import { SpeciesName } from "./SpeciesName";

/** Search the care guide by name: care profiles ("succulent") first, then plants. */
export function GuideSearch({ profiles }: { profiles: CareProfileSummary[] }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [query] = useDebouncedValue(search, 250);
  const results = useSpeciesSearch(query);
  const searching = query.trim().length >= MIN_SEARCH_LENGTH;
  const plants = (searching && results.data) || [];
  const matching = searching ? searchProfiles(profiles, query) : [];
  const count = matching.length + plants.length;

  return (
    <Stack gap={searching ? "xs" : 0}>
      <TextInput
        type="search"
        label={t("guide.searchLabel")}
        placeholder={t("guide.searchPlaceholder")}
        leftSection={<IconSearch size={16} />}
        rightSection={results.isFetching ? <Loader size="xs" /> : null}
        value={search}
        onChange={(event) => {
          setSearch(event.currentTarget.value);
        }}
      />
      <ErrorAlert error={results.error} />
      {/* Always on the page, so that screen readers say it when it changes. */}
      <Text size="sm" c="dimmed" role="status">
        {searching &&
          results.data &&
          (count > 0 ? t("guide.resultCount", { count }) : t("guide.noResults"))}
      </Text>
      {count > 0 && (
        <Paper withBorder radius="lg" p="xs">
          <Stack gap={0}>
            {matching.map((profile) => (
              <Result
                key={profile.key}
                to={`/guide/profiles/${profile.key}`}
                badge={t("guide.careProfile")}
              >
                <Text fw={500} truncate>
                  {profile.name}
                </Text>
              </Result>
            ))}
            {plants.map((hit) => (
              <Result
                key={hit.id}
                to={`/guide/species/${String(hit.id)}`}
                badge={hit.care_profile?.name}
              >
                <SpeciesName species={hit} />
                {hit.matched_name && hit.matched_name !== hit.common_name && (
                  <Text size="xs" c="dimmed">
                    {t("guide.matched", { name: hit.matched_name })}
                  </Text>
                )}
              </Result>
            ))}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}

function Result({ to, badge, children }: { to: string; badge?: string; children: ReactNode }) {
  return (
    <UnstyledButton component={Link} to={to} p="xs">
      <Group justify="space-between" wrap="nowrap" gap="sm">
        <Stack gap={0} style={{ minWidth: 0 }}>
          {children}
        </Stack>
        {badge && (
          <Badge variant="light" style={{ flexShrink: 0 }}>
            {badge}
          </Badge>
        )}
      </Group>
    </UnstyledButton>
  );
}
