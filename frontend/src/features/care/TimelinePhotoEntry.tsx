import { Group, Image, Stack, Text, ThemeIcon, UnstyledButton } from "@mantine/core";
import { IconPhoto } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { TimelineItem } from "../../api/care";
import type { Photo } from "../../api/plants";
import { TimelineWhen } from "./TimelineWhen";

/** A photo in a plant's history; opens it in the photo viewer. */
export function TimelinePhotoEntry({
  item,
  onOpen,
}: {
  item: TimelineItem;
  onOpen: (photo: Photo) => void;
}) {
  const { t } = useTranslation();
  const photo = item.photo;
  if (!photo) {
    return null;
  }
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <ThemeIcon variant="light" radius="xl" size="lg" color="blue">
        <IconPhoto size={18} aria-hidden />
      </ThemeIcon>
      <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
        <Text fw={500}>{photo.caption || t("care.photo")}</Text>
        <TimelineWhen at={item.at} />
        <UnstyledButton
          w={160}
          aria-label={photo.caption || t("care.photo")}
          onClick={() => {
            onOpen(photo);
          }}
        >
          <Image src={photo.thumbnail_url} alt="" radius="md" h={120} fit="cover" />
        </UnstyledButton>
      </Stack>
    </Group>
  );
}
