import { Loader, Modal } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useAllPhotos } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { TimeLapsePlayer } from "./TimeLapsePlayer";

interface TimeLapseDialogProps {
  plantId: number;
  plantName: string;
  opened: boolean;
  onClose: () => void;
}

/** The plant's growth, photo by photo, in a dialog; its photos are only fetched once opened. */
export function TimeLapseDialog({ plantId, plantName, opened, onClose }: TimeLapseDialogProps) {
  const { t } = useTranslation();
  const photos = useAllPhotos(plantId, opened);
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t("plants.timeLapse.title", { name: plantName })}
      size="lg"
    >
      {photos.isPending && <Loader role="status" aria-label={t("common.loading")} mx="auto" />}
      <ErrorAlert error={photos.error} />
      {photos.data && <TimeLapsePlayer photos={photos.data} />}
    </Modal>
  );
}
