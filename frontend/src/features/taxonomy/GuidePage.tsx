import {
  SegmentedControl,
  SimpleGrid,
  Group,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { IconBook } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type CareProfileSummary, useCareProfiles } from "../../api/taxonomy";
import { PageHeader } from "../../components/PageHeader";
import { ErrorAlert } from "../../components/ErrorAlert";
import { RowLink } from "../../components/RowLink";
import { GuideSearch } from "./GuideSearch";

// Profiles for "either" setting show under both Indoor and Outdoor.
const FILTERS = ["all", "indoor", "outdoor"] as const;
type Filter = (typeof FILTERS)[number];

/** The care guide: search plants by name, or browse the care profiles (indoor or outdoor). */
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

      <Stack gap="sm">
        <Group justify="space-between" gap="sm">
          <Title order={2} fz="h4">
            {t("guide.profiles")}
          </Title>
          <SegmentedControl
            aria-label={t("guide.showProfiles")}
            value={setting}
            onChange={(value) => {
              setSetting(value);
            }}
            data={FILTERS.map((value) => ({ value, label: t(`guide.filters.${value}`) }))}
          />
        </Group>
        <ErrorAlert error={profiles.error} />
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
          {shown.map((profile) => (
            <ProfileLink key={profile.key} profile={profile} />
          ))}
        </SimpleGrid>
      </Stack>
    </Stack>
  );
}

function ProfileLink({ profile }: { profile: CareProfileSummary }) {
  const { t } = useTranslation();
  return (
    <Paper
      component={Link}
      to={`/guide/profiles/${profile.key}`}
      withBorder
      radius="lg"
      px="md"
      py="sm"
      c="var(--mantine-color-text)"
      td="none"
    >
      <Stack gap={2}>
        <Group justify="space-between" wrap="nowrap" align="baseline" gap="xs">
          <Text fw={600} truncate>
            {profile.name}
          </Text>
          <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
            {t("guide.genusCount", { count: profile.genus_count })}
          </Text>
        </Group>
        <Text size="sm" c="dimmed" lineClamp={2} lh={1.4}>
          {profile.description}
        </Text>
      </Stack>
    </Paper>
  );
}
