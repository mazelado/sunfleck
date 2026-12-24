import { Button, Container, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";

import { useCareProfile, useSpecies } from "../../api/taxonomy";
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
import { KindLinks } from "./KindLinks";
import { SafetyNotice } from "./SafetyNotice";
import { useSouthern } from "./useSouthern";
import { WishButton } from "./WishButton";

/** A genus or species: its names, and the care its profile suggests. */
export function SpeciesPage() {
  const { t } = useTranslation();
  const areas = useAreas();
  const southern = useSouthern();
  const species = useSpecies(Number(useParams().taxonId));
  const profile = useCareProfile(species.data?.care_profile?.key ?? null);
  const canEdit = useCanEdit();
  const back = { to: guideAddress(), label: t("guide.title") };

  if (species.isPending) {
    return <FullPageLoader />;
  }
  if (!species.data) {
    return (
      <Container size="reading" px={0}>
        <Stack gap="lg">
          <PageHeader title={t("guide.species")} back={back} />
          <LoadError query={species} />
        </Stack>
      </Container>
    );
  }
  const data = species.data;
  const details: [string, string][] = [
    ...(data.common_names.length > 1
      ? [[t("guide.commonNames"), data.common_names.slice(1).join(", ")] as [string, string]]
      : []),
    ...(data.synonyms.length > 0
      ? [[t("guide.olderNames"), data.synonyms.join(", ")] as [string, string]]
      : []),
  ];

  // Hosta's common name is "hosta": no need to say it twice.
  const named = Boolean(
    data.common_name && data.common_name.toLowerCase() !== data.scientific_name.toLowerCase(),
  );

  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={data.common_name ? sentenceCase(data.common_name) : data.scientific_name}
          back={back}
          subtitle={
            <Text c="dimmed">
              {named && (
                <>
                  <i>{data.scientific_name}</i> ·{" "}
                </>
              )}
              {t("guide.inFamily", { family: data.family })}
            </Text>
          }
        />
        {canEdit && areas.collection && <WishButton species={data} />}
        <SafetyNotice
          toxicity={data.toxicity}
          harm={data.harmful_to_people}
          kinds={data.harmful_kinds}
          showUnknown
        />
        {(details.length > 0 || data.note) && (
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
        )}
        <KindLinks title={t("guide.kindsOfGenus")} kinds={data.kinds} />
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
    </Container>
  );
}
