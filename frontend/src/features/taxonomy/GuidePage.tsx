import { SegmentedControl, SimpleGrid, Group, Paper, Stack, ThemeIcon, Title } from "@mantine/core";
import { IconBook } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type CareProfileSummary, useCareProfiles } from "../../api/taxonomy";
import { PageHeader } from "../../components/PageHeader";
import { ErrorAlert } from "../../components/ErrorAlert";
import { RowLink } from "../../components/RowLink";
import { sentenceCase } from "../../lib/text";
import { GuideSearch } from "./GuideSearch";
import { PROFILE_GROUPS, type ProfileGroup, profileLook } from "./profileLook";
import { ProfileTile } from "./ProfileTile";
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
 * all in groups (indoor or outdoor).
 */
export function GuidePage() {
  const { t } = useTranslation();
  const profiles = useCareProfiles();
  const [setting, setSetting] = useState<Filter>("all");
  const shown = (profiles.data ?? []).filter(
    (profile) => setting === "all" || profile.setting === setting || profile.setting === "either",
  );

  return (
    <Stack gap="lg">
      <PageHeader title={t("guide.title")} subtitle={t("guide.intro")} />

      <GuideSearch profiles={profiles.data ?? []} />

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
              setSetting(value);
            }}
            data={FILTERS.map((value) => ({ value, label: t(`guide.filters.${value}`) }))}
          />
        </Group>
        <ErrorAlert error={profiles.error} />
        {GROUPS.map((group) => {
          const inGroup = shown.filter((profile) => profileLook(profile.key).group === group);
          return inGroup.length === 0 ? null : (
            <Stack key={group} gap="xs">
              <Title order={3} fz="h5">
                {t(`guide.groups.${group}`)}
              </Title>
              <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="sm">
                {inGroup.map((profile) => (
                  <ProfileTile key={profile.key} profile={profile} detail={examples(profile)} />
                ))}
              </SimpleGrid>
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}
