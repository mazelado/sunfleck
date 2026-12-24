import { AspectRatio, Card, Stack, Text } from "@mantine/core";
import { Link } from "react-router";

import type { CareProfileSummary } from "../../api/taxonomy";
import { PlantImage } from "../plants/PlantImage";
import { ProfileDrawing } from "./ProfileDrawing";

interface ProfileTileProps {
  profile: CareProfileSummary;
  /** Under its name: plants people know, or the household's own. */
  detail: string;
  /** A photo of the household's, instead of the drawing. */
  photo?: string | null;
}

/** A care profile in the guide: a picture, its name, and a few plants it's for. */
export function ProfileTile({ profile, detail, photo }: ProfileTileProps) {
  return (
    <Card
      component={Link}
      to={`/guide/profiles/${profile.key}`}
      withBorder
      radius="lg"
      padding={0}
      h="100%"
    >
      <AspectRatio ratio={4 / 3}>
        {photo ? (
          <PlantImage src={photo} alt="" height="100%" />
        ) : (
          <ProfileDrawing profile={profile.key} />
        )}
      </AspectRatio>
      <Stack gap={2} p="sm">
        <Text fw={600} lh={1.3}>
          {profile.name}
        </Text>
        <Text size="sm" c="dimmed" lh={1.4} lineClamp={3}>
          {detail}
        </Text>
      </Stack>
    </Card>
  );
}
