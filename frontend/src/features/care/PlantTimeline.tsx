import { Button, Center, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type CareEvent, useTimeline } from "../../api/care";
import type { Photo } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { CareEventDialog } from "./CareEventDialog";
import { TimelineCareEntry } from "./TimelineCareEntry";
import { TimelinePhotoEntry } from "./TimelinePhotoEntry";
import { WaitingCareEntries } from "./WaitingCareEntries";

interface PlantTimelineProps {
  plantId: number;
  canEdit: boolean;
  /** Opens a photo in the photo viewer. */
  onOpenPhoto: (photo: Photo) => void;
}

/** The plant's history: care and photos, newest first. */
export function PlantTimeline({ plantId, canEdit, onOpenPhoto }: PlantTimelineProps) {
  const { t } = useTranslation();
  const timeline = useTimeline(plantId);
  const [editing, setEditing] = useState<CareEvent | null>(null);
  const items = timeline.data?.pages.flatMap((page) => page.items) ?? [];
  // Only the latest watering asks for soil feedback, so the history doesn't nag; and not one
  // estimated when the plant was added, since nobody saw the soil that day.
  const latestWatering = items.find((item) => item.care_event?.care_type.counts_as_watering);
  const askFeedbackFor =
    canEdit &&
    latestWatering?.care_event &&
    !latestWatering.care_event.feedback &&
    !latestWatering.care_event.estimated
      ? latestWatering.care_event.id
      : null;

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="md">
        <Title order={2} fz="h4">
          {t("care.history")}
        </Title>
        <ErrorAlert error={timeline.error} />
        <WaitingCareEntries plantId={plantId} />
        {!timeline.isPending && items.length === 0 && (
          <Text size="sm" c="dimmed">
            {t("care.noHistory")}
          </Text>
        )}
        {items.map((item) =>
          item.care_event ? (
            <TimelineCareEntry
              key={`care-${String(item.care_event.id)}`}
              event={item.care_event}
              canEdit={canEdit}
              askFeedback={item.care_event.id === askFeedbackFor}
              onEdit={setEditing}
            />
          ) : (
            <TimelinePhotoEntry
              key={`photo-${String(item.photo?.id)}`}
              item={item}
              onOpen={onOpenPhoto}
            />
          ),
        )}
        {timeline.hasNextPage && (
          <Center>
            <Button
              variant="default"
              size="xs"
              loading={timeline.isFetchingNextPage}
              onClick={() => void timeline.fetchNextPage()}
            >
              {t("plants.showMore")}
            </Button>
          </Center>
        )}
      </Stack>
      {editing && (
        <CareEventDialog
          plantId={plantId}
          event={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </Paper>
  );
}
