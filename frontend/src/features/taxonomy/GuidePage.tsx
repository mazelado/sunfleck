import { SegmentedControl, Group, Paper, Stack, ThemeIcon, Title } from "@mantine/core";
import { IconBook, IconStethoscope } from "@tabler/icons-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";

import { usePlantsByProfile } from "../../api/plants";
import { type CareProfileSummary, useCareProfiles } from "../../api/taxonomy";
import { PageHeader } from "../../components/PageHeader";
import { LoadError } from "../../components/LoadError";
import { RowLink } from "../../components/RowLink";
import { sentenceCase } from "../../lib/text";
import { PlantsSkeleton } from "../plants/PlantsSkeleton";
import { rememberGuide } from "./guideAddress";
import { GuideSearch } from "./GuideSearch";
import { PROFILE_GROUPS, type ProfileGroup, profileLook } from "./profileLook";
import { ProfileTile } from "./ProfileTile";
import { TileGrid } from "./TileGrid";
import { YourProfiles } from "./YourProfiles";

// Profiles for "either" setting show under both Indoor and Outdoor.
const FILTERS = ["all", "indoor", "outdoor"] as const;
type Filter = (typeof FILTERS)[number];

const GROUPS = Object.keys(PROFILE_GROUPS) as ProfileGroup[];

/** "Monstera, philodendron, pothos"; nothing if that only repeats the profile's name. */
function examples({ name, example_names }: CareProfileSummary): string {
  return sentenceCase(
    example_names.filter((example) => example.toLowerCase() !== name.toLowerCase()).join(", "),
  );
}

/**
 * The care guide: search plants by name, see the profiles of your own plants, or browse them
 * all in groups (indoor or outdoor). The search and the filter are in the address, so Back
 * returns to them.
 */
export function GuidePage() {
  const { t } = useTranslation();
  const profiles = useCareProfiles();
  const own = usePlantsByProfile();
  // Both, so the page doesn't move once your own are known; without yours if that fails.
  const loading = profiles.isPending || (!own.isFetched && own.failureCount === 0);
  const [params, setParams] = useSearchParams();
  const setting: Filter = FILTERS.find((filter) => filter === params.get("show")) ?? "all";
  const change = (name: "q" | "show", value: string) => {
    setParams(
      (now) => {
        const next = new URLSearchParams(now);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  };
  const query = params.toString();
  useEffect(() => {
    rememberGuide(query && `?${query}`);
  }, [query]);
  const shown = (profiles.data ?? []).filter(
    (profile) => setting === "all" || profile.setting === setting || profile.setting === "either",
  );

  return (
    <Stack gap="lg">
      <PageHeader title={t("guide.title")} subtitle={t("guide.intro")} />

      <GuideSearch
        profiles={profiles.data ?? []}
        query={params.get("q") ?? ""}
        onSearch={(text) => {
          change("q", text.trim());
        }}
      />

      {loading ? (
        <PlantsSkeleton />
      ) : (
        <>
          <YourProfiles profiles={profiles.data ?? []} />

          <Paper withBorder radius="lg" p="xs">
            <RowLink
              to="/guide/glossary"
              leading={
                <ThemeIcon variant="light" radius="xl" aria-hidden>
                  <IconBook size={16} />
                </ThemeIcon>
              }
              title={t("guide.glossary")}
              description={t("guide.glossaryHelp")}
            />
            <RowLink
              to="/plants"
              leading={
                <ThemeIcon variant="light" radius="xl" aria-hidden>
                  <IconStethoscope size={16} />
                </ThemeIcon>
              }
              title={t("symptomGuide.button")}
              description={t("guide.wrongHelp")}
            />
          </Paper>

          <Stack gap="md">
            <Group justify="space-between" gap="sm">
              <Title order={2} fz="h4">
                {t("guide.profiles")}
              </Title>
              <SegmentedControl
                aria-label={t("guide.showProfiles")}
                bg="var(--sunfleck-track)"
                value={setting}
                onChange={(value) => {
                  change("show", value === "all" ? "" : value);
                }}
                data={FILTERS.map((value) => ({ value, label: t(`guide.filters.${value}`) }))}
              />
            </Group>
            <LoadError query={profiles} />
            {GROUPS.map((group) => {
              const inGroup = shown.filter((profile) => profileLook(profile.key).group === group);
              return inGroup.length === 0 ? null : (
                <Stack key={group} gap="xs">
                  <Title order={3} fz="h5">
                    {t(`guide.groups.${group}`)}
                  </Title>
                  <TileGrid>
                    {inGroup.map((profile) => (
                      <li key={profile.key}>
                        <ProfileTile profile={profile} detail={examples(profile)} />
                      </li>
                    ))}
                  </TileGrid>
                </Stack>
              );
            })}
          </Stack>
        </>
      )}
    </Stack>
  );
}
