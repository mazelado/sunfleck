import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconHeart } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";

import { useCareProfile, useSpecies } from "../../api/taxonomy";
import { useSaveWish } from "../../api/wishlist";
import { useCanEdit } from "../../lib/useCanEdit";
import { PageHeader } from "../../components/PageHeader";
import { ErrorAlert } from "../../components/ErrorAlert";
import { sentenceCase } from "../../lib/text";
import { FullPageLoader } from "../../components/FullPageLoader";
import { LoadError } from "../../components/LoadError";
import { useAreas } from "../../lib/useAreas";
import { CareProfileFacts } from "./CareProfileFacts";
import { CropTiming } from "./CropTiming";
import { guideAddress } from "./guideAddress";
import { SafetyNotice } from "./SafetyNotice";
import { useSouthern } from "./useSouthern";

/** A genus or species: its names, and the care its profile suggests. */
export function SpeciesPage() {
  const { t } = useTranslation();
  const areas = useAreas();
  const southern = useSouthern();
  const species = useSpecies(Number(useParams().taxonId));
  const profile = useCareProfile(species.data?.care_profile?.key ?? null);
  const canEdit = useCanEdit();
  const saveWish = useSaveWish();

  if (species.isPending) {
    return <FullPageLoader />;
  }
  if (!species.data) {
    return (
      <Stack gap="lg">
        <PageHeader
          title={t("guide.species")}
          back={{ to: guideAddress(), label: t("guide.title") }}
        />
        <LoadError query={species} />
      </Stack>
    );
  }
  const data = species.data;
  const details: [string, string][] = [
    [t("guide.family"), data.family],
    ...(data.common_names.length > 1
      ? [[t("guide.commonNames"), data.common_names.slice(1).join(", ")] as [string, string]]
      : []),
    ...(data.synonyms.length > 0
      ? [[t("guide.olderNames"), data.synonyms.join(", ")] as [string, string]]
      : []),
  ];

  return (
    <Stack gap="lg">
      <PageHeader
        title={data.common_name ? sentenceCase(data.common_name) : data.scientific_name}
        back={{ to: guideAddress(), label: t("guide.title") }}
        subtitle={
          data.common_name && (
            <Text c="dimmed" fs="italic">
              {data.scientific_name}
            </Text>
          )
        }
      />
      {canEdit && areas.collection && (
        <Button
          variant="light"
          leftSection={<IconHeart size={16} />}
          loading={saveWish.isPending}
          style={{ alignSelf: "flex-start" }}
          onClick={() => {
            const name = data.common_name ? sentenceCase(data.common_name) : data.scientific_name;
            saveWish.mutate(
              { body: { name, taxon_id: data.id, link: "", notes: "" } },
              {
                onSuccess: () => {
                  notifications.show({ message: t("wishlist.added", { name }) });
                },
              },
            );
          }}
        >
          {t("wishlist.addToWishlist")}
        </Button>
      )}
      <ErrorAlert error={saveWish.error} />
      <SafetyNotice
        toxicity={data.toxicity}
        harm={data.harmful_to_people}
        kinds={data.harmful_kinds}
        showUnknown
      />
      <Paper withBorder radius="lg" p="lg">
        <Stack gap="xs">
          {details.map(([label, value]) => (
            <Group key={label} gap="xs" wrap="nowrap" align="baseline">
              <Text size="sm" c="dimmed" w={110} style={{ flexShrink: 0 }}>
                {label}
              </Text>
              <Text size="sm">{value}</Text>
            </Group>
          ))}
          {data.note && <Text size="sm">{data.note}</Text>}
        </Stack>
      </Paper>
      {data.crop && <CropTiming crop={data.crop} taxonId={data.id} />}
      {data.care_profile && (
        <Paper withBorder radius="lg" p="lg">
          <Stack gap="md">
            <Group justify="space-between">
              <Stack gap={0}>
                <Text size="xs" c="dimmed">
                  {t("guide.careProfile")}
                </Text>
                <Title order={2} fz="h4" data-name>
                  {data.care_profile.name}
                </Title>
              </Stack>
              <Button
                component={Link}
                to={`/guide/profiles/${data.care_profile.key}`}
                variant="light"
                size="xs"
              >
                {t("guide.seeProfile")}
              </Button>
            </Group>
            <ErrorAlert error={profile.error} />
            {profile.data && <CareProfileFacts profile={profile.data} southern={southern} />}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
