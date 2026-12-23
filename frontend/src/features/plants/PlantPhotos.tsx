import {
  Button,
  Center,
  Group,
  Image,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { IconPlayerPlay } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePhotos } from "../../api/photos";
import type { Photo, Plant } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { AddPhotoButton } from "./AddPhotoButton";
import { formatDateTime } from "./dates";
import { hasTimeLapse } from "./timeLapse";
import { TimeLapseDialog } from "./TimeLapseDialog";

interface PlantPhotosProps {
  plant: Plant;
  canEdit: boolean;
  onOpen: (photo: Photo) => void;
  /** Open a photo just added on choosing the part it shows. */
  onCrop: (photo: Photo) => void;
}

/** A plant's photos, newest first, with a button to add more. Not shown while its cover is the
 * only one. */
export function PlantPhotos({ plant, canEdit, onOpen, onCrop }: PlantPhotosProps) {
  const { t, i18n } = useTranslation();
  const photos = usePhotos(plant.id);
  const items = photos.data?.pages.flatMap((page) => page.items) ?? [];
  const [timeLapse, setTimeLapse] = useState(false);
  // Its only photo is already at the top of the page, with the button to add more.
  if (items.length === 1 && items[0]?.id === plant.cover_photo?.id) return null;

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={2} fz="h4">
            {t("plants.photos")}
          </Title>
          <Group gap="xs">
            {hasTimeLapse(items, photos.data?.pages[0]?.count ?? 0) && (
              <Button
                size="xs"
                variant="light"
                leftSection={<IconPlayerPlay size={14} />}
                onClick={() => {
                  setTimeLapse(true);
                }}
              >
                {t("plants.timeLapse.open")}
              </Button>
            )}
            {canEdit && <AddPhotoButton plantId={plant.id} onCrop={onCrop} />}
          </Group>
        </Group>
        <ErrorAlert error={photos.error} />
        {!photos.isPending && items.length === 0 && (
          <Text size="sm" c="dimmed">
            {t("plants.noPhotos")}
          </Text>
        )}
        <SimpleGrid cols={{ base: 3, sm: 4 }} spacing="xs">
          {items.map((photo) => (
            <UnstyledButton
              key={photo.id}
              aria-label={
                photo.caption ||
                t("plants.photoTakenOn", { date: formatDateTime(photo.taken_at, i18n.language) })
              }
              onClick={() => {
                onOpen(photo);
              }}
            >
              <Image src={photo.thumbnail_url} alt="" radius="md" h={100} fit="cover" />
            </UnstyledButton>
          ))}
        </SimpleGrid>
        {photos.hasNextPage && (
          <Center>
            <Button
              variant="default"
              size="xs"
              loading={photos.isFetchingNextPage}
              onClick={() => void photos.fetchNextPage()}
            >
              {t("plants.showMore")}
            </Button>
          </Center>
        )}
      </Stack>
      <TimeLapseDialog
        plantId={plant.id}
        plantName={plant.nickname}
        opened={timeLapse}
        onClose={() => {
          setTimeLapse(false);
        }}
      />
    </Paper>
  );
}
