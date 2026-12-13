import { Button, FileButton, Group, Loader, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconCamera } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useSetCoverPhoto, useUploadPhoto } from "../../api/photos";
import type { Photo } from "../../api/plants";
import { useErrorMessage } from "../../api/useErrorMessage";
import { preparePhoto } from "../../lib/photos";

interface AddPhotoButtonProps {
  plantId: number;
  /**
   * On the plant's cover, named after the plant: a labelled button over the photo, or over the
   * placeholder of a plant without one. The photo it adds (the last,
   * of several) becomes the cover.
   */
  cover?: { plantName: string; hasPhoto: boolean };
  /** Offered in the "Photo added" message, to choose the part of the photo to show. */
  onCrop?: (photo: Photo) => void;
}

/** Take or choose photos (phones offer the camera) and upload them, shrunk first. */
export function AddPhotoButton({ plantId, cover, onCrop }: AddPhotoButtonProps) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const upload = useUploadPhoto(plantId);
  const setCover = useSetCoverPhoto(plantId);
  // Which photo is being added, of how many; null when none is.
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);

  async function handleFiles(files: File[]) {
    let added: Photo | null = null;
    try {
      for (const [index, file] of files.entries()) {
        setProgress({ current: index + 1, total: files.length });
        try {
          const photo = await upload.mutateAsync(await preparePhoto(file));
          added = photo;
          const id = `photo-${String(photo.id)}`;
          const offerCrop = onCrop && files.length === 1;
          notifications.show({
            id,
            // Long enough to see Crop: in the usability test, it went by unnoticed.
            autoClose: offerCrop ? 8000 : undefined,
            message: offerCrop ? (
              <Group justify="space-between" wrap="nowrap">
                <Text size="sm">{t("plants.photoAdded")}</Text>
                <Button
                  size="compact-sm"
                  variant="light"
                  onClick={() => {
                    notifications.hide(id);
                    onCrop(photo);
                  }}
                >
                  {t("photoCrop.button")}
                </Button>
              </Group>
            ) : (
              t("plants.photoAdded")
            ),
          });
        } catch (error) {
          notifications.show({ color: "red", message: `${file.name}: ${errorMessage(error)}` });
        }
      }
      if (cover && added) {
        try {
          await setCover.mutateAsync(added.id);
        } catch (error) {
          notifications.show({ color: "red", message: errorMessage(error) });
        }
      }
    } finally {
      setProgress(null);
    }
  }

  // Several photos take a while, so the button says how far it has got (one just spins).
  // Screen readers hear "Photo added." for each one already, so this needs no live region.
  const counting = progress !== null && progress.total > 1;
  // The label is left out while counting, so that the count is what the button is called.
  const label = cover && !counting ? t("plants.addPhotoOf", { name: cover.plantName }) : undefined;
  return (
    <FileButton onChange={(files) => void handleFiles(files)} accept="image/*" multiple>
      {(props) => (
        // Labelled over a photo too: in the usability test, a camera icon alone was missed.
        <Button
          {...props}
          variant={cover ? "default" : "light"}
          size={cover ? "sm" : "xs"}
          radius={cover ? "xl" : undefined}
          loading={progress !== null && !counting}
          disabled={counting}
          aria-label={label}
          className={
            [cover && "sunfleck-cover-button", counting && "sunfleck-busy-button"]
              .filter(Boolean)
              .join(" ") || undefined
          }
          leftSection={
            counting ? <Loader size={cover ? 18 : 14} /> : <IconCamera size={cover ? 18 : 14} />
          }
        >
          {counting ? t("plants.addingPhoto", progress) : t("plants.addPhoto")}
        </Button>
      )}
    </FileButton>
  );
}
