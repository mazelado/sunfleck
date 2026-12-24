import { Anchor, Card, Container, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";

import { useLookBack } from "../../api/lookBack";
import { usePlant } from "../../api/plants";
import { PageLoadError } from "../../components/PageLoadError";
import { PageHeader } from "../../components/PageHeader";
import { useCanEdit } from "../../lib/useCanEdit";
import { formatDate } from "./dates";
import { LookBackFacts } from "./LookBackFacts";
import { duration } from "./lookBackText";
import { LossCauseField } from "./LossCauseField";
import { PlantSkeleton } from "./PlantSkeleton";

/**
 * Looking back at a plant that died: the facts from its history next to what Sunfleck
 * suggested, never a verdict (the Uvularia plan, C3, and its content review in docs/).
 */
export function LookBackPage() {
  const { t, i18n } = useTranslation();
  const plantId = Number(useParams().plantId);
  const plant = usePlant(plantId);
  const facts = useLookBack(plantId);
  const canEdit = useCanEdit();

  if (plant.isPending || facts.isPending) return <PlantSkeleton />;
  if (!plant.data) {
    return (
      <PageLoadError
        title={t("plants.notShown")}
        back={{ to: "/plants", label: t("plants.title") }}
        query={plant}
      />
    );
  }
  if (!facts.data) {
    return (
      <PageLoadError
        title={t("lookBack.title", { plant: plant.data.nickname })}
        back={{ to: `/plants/${String(plantId)}`, label: plant.data.nickname }}
        query={facts}
      />
    );
  }
  const { data } = plant;
  const { arrived_on: arrived, died_on: died } = facts.data;
  const profile = data.care_profile;

  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={t("lookBack.title", { plant: data.nickname })}
          back={{ to: `/plants/${String(data.id)}`, label: data.nickname }}
        />
        <Text>
          {died
            ? t("lookBack.withYou", {
                plant: data.nickname,
                duration: duration(arrived, died, t),
                start: formatDate(arrived, i18n.language),
                end: formatDate(died, i18n.language),
              })
            : t("lookBack.withYouSince", {
                plant: data.nickname,
                start: formatDate(arrived, i18n.language),
              })}{" "}
          {t("lookBack.intro")}
        </Text>
        <Card withBorder radius="lg" p="lg">
          <Stack gap="sm">
            <Title order={2} fz="h4">
              {t("lookBack.factsTitle")}
            </Title>
            <LookBackFacts plant={data} facts={facts.data} />
          </Stack>
        </Card>
        <LossCauseField plant={data} canEdit={canEdit} />
        <Text size="sm" c="dimmed">
          {t("lookBack.closing")}{" "}
          {profile && (
            <Anchor component={Link} to={`/guide/profiles/${profile.key}`} inherit>
              {t("lookBack.profileLink", { profile: profile.name })}
            </Anchor>
          )}
        </Text>
      </Stack>
    </Container>
  );
}
