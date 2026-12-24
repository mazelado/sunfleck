import { Stack, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { usePlantsByProfile } from "../../api/plants";
import type { CareProfileSummary } from "../../api/taxonomy";
import { ErrorAlert } from "../../components/ErrorAlert";
import { ProfileTile } from "./ProfileTile";
import { TileGrid } from "./TileGrid";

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
      <TileGrid>
        {yours.map(({ profile, own }) => (
          <li key={profile.key}>
            <ProfileTile
              profile={profile}
              detail={own.nicknames.join(", ")}
              photo={own.cover_thumbnail_url}
            />
          </li>
        ))}
      </TileGrid>
    </Stack>
  );
}
