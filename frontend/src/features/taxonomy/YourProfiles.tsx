import { SimpleGrid, Stack, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { usePlantsByProfile } from "../../api/plants";
import type { CareProfileSummary } from "../../api/taxonomy";
import { ErrorAlert } from "../../components/ErrorAlert";
import { ProfileTile } from "./ProfileTile";

/** The care profiles of the household's own plants, with their photos; nothing without any. */
export function YourProfiles({ profiles }: { profiles: CareProfileSummary[] }) {
  const { t } = useTranslation();
  const plants = usePlantsByProfile();
  const yours = profiles.flatMap((profile) => {
    const own = plants.data?.find((each) => each.care_profile === profile.key);
    return own ? [{ profile, own }] : [];
  });
  if (yours.length === 0) {
    return <ErrorAlert error={plants.error} />;
  }
  return (
    <Stack gap="sm">
      <Title order={2} fz="h4">
        {t("guide.forYourPlants")}
      </Title>
      <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="sm">
        {yours.map(({ profile, own }) => (
          <ProfileTile
            key={profile.key}
            profile={profile}
            detail={own.nicknames.join(", ")}
            photo={own.cover_thumbnail_url}
          />
        ))}
      </SimpleGrid>
    </Stack>
  );
}
