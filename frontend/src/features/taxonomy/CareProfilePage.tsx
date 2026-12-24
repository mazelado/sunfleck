import { Badge, Container, Paper, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";

import { useCareProfile } from "../../api/taxonomy";
import { PageHeader } from "../../components/PageHeader";
import { FullPageLoader } from "../../components/FullPageLoader";
import { LoadError } from "../../components/LoadError";
import { CareProfileFacts } from "./CareProfileFacts";
import { guideAddress } from "./guideAddress";
import { KindLinks } from "./KindLinks";
import { ProfileDrawing } from "./ProfileDrawing";
import { ProfilePlants } from "./ProfilePlants";
import { ProfileSources } from "./ProfileSources";
import { ProfileWatering } from "./ProfileWatering";
import { useSouthern } from "./useSouthern";

export function CareProfilePage() {
  const { t } = useTranslation();
  const key = useParams().key ?? "";
  const profile = useCareProfile(key);
  const southern = useSouthern();

  if (profile.isPending) {
    return <FullPageLoader />;
  }
  if (!profile.data) {
    return (
      <Container size="reading" px={0}>
        <Stack gap="lg">
          <PageHeader
            title={t("guide.careProfile")}
            back={{ to: guideAddress(), label: t("guide.title") }}
          />
          <LoadError query={profile} />
        </Stack>
      </Container>
    );
  }
  const data = profile.data;
  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={data.name}
          back={{ to: guideAddress(), label: t("guide.title") }}
          media={
            <Paper radius="lg" h={170} style={{ overflow: "hidden" }}>
              <ProfileDrawing profile={data.key} />
            </Paper>
          }
          badge={
            <Badge variant="light" color="gray">
              {t(`guide.settings.${data.setting}`)}
            </Badge>
          }
          subtitle={
            <>
              <Text>{data.description}</Text>
              {data.notes && <Text size="sm">{data.notes}</Text>}
            </>
          }
        />
        <ProfileWatering profile={data} southern={southern} />
        <Paper withBorder radius="lg" p="lg">
          <CareProfileFacts profile={data} southern={southern} withoutWater />
        </Paper>
        <ProfilePlants profile={data.key} />
        <KindLinks title={t("guide.genera")} kinds={data.kinds} />
        <ProfileSources profile={data} />
      </Stack>
    </Container>
  );
}
