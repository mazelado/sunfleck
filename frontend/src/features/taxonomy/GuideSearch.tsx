import { Loader, Paper, Stack, Text, TextInput, UnstyledButton } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type CareProfileSummary, MIN_SEARCH_LENGTH, useSpeciesSearch } from "../../api/taxonomy";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useAddressSearch } from "../../lib/useAddressSearch";
import { searchProfiles } from "./searchProfiles";
import { SpeciesName } from "./SpeciesName";

interface GuideSearchProps {
  profiles: CareProfileSummary[];
  /** What's searched for, in the page's address. */
  query: string;
  onSearch: (text: string) => void;
}

/** Search the care guide by name: care profiles ("succulent") first, then plants. */
export function GuideSearch({ profiles, query, onSearch }: GuideSearchProps) {
  const { t } = useTranslation();
  const [search, changeSearch] = useAddressSearch(query, onSearch);
  const results = useSpeciesSearch(query);
  const searching = query.trim().length >= MIN_SEARCH_LENGTH;
  const plants = (searching && results.data) || [];
  const matching = searching ? searchProfiles(profiles, query) : [];
  const count = matching.length + plants.length;

  return (
    <Stack gap={search.trim() ? "xs" : 0}>
      <TextInput
        type="search"
        label={t("guide.searchLabel")}
        placeholder={t("guide.searchPlaceholder")}
        leftSection={<IconSearch size={16} />}
        rightSection={results.isFetching ? <Loader size="xs" /> : null}
        value={search}
        onChange={(event) => {
          changeSearch(event.currentTarget.value);
        }}
      />
      <ErrorAlert error={results.error} />
      {/* Always on the page, so that screen readers say it when it changes. */}
      <Text size="sm" c="dimmed" role="status">
        {search.trim().length === 1 && t("guide.searchHint")}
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
                detail={t("guide.careProfile")}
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
                detail={[hit.rank === "genus" && t("guide.allKinds"), hit.care_profile?.name]
                  .filter(Boolean)
                  .join(" · ")}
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

function Result({ to, detail, children }: { to: string; detail: string; children: ReactNode }) {
  return (
    <UnstyledButton component={Link} to={to} p="xs">
      {children}
      {detail && (
        <Text size="xs" c="dimmed">
          {detail}
        </Text>
      )}
    </UnstyledButton>
  );
}
