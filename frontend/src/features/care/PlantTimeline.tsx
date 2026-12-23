import { Button, Center, Paper, Stack, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type CareEvent, useTimeline } from "../../api/care";
import type { Photo } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { CareEventDialog } from "./CareEventDialog";
import { TimelineCareEntry } from "./TimelineCareEntry";
import { TimelinePhotoEntry } from "./TimelinePhotoEntry";
import { useSoilToAsk } from "./useSoilToAsk";
import { WaitingCareEntries } from "./WaitingCareEntries";

interface PlantTimelineProps {
  plantId: number;
  canEdit: boolean;
  /** Opens a photo in the photo viewer. */
  onOpenPhoto: (photo: Photo) => void;
}

// What shows at first: enough to see how it has been lately, on a page with much else.
const SHOWN_FIRST = 5;

/** The plant's history: care and photos, newest first; the older ones on a tap. */
export function PlantTimeline({ plantId, canEdit, onOpenPhoto }: PlantTimelineProps) {
  const { t } = useTranslation();
  const timeline = useTimeline(plantId);
  const [editing, setEditing] = useState<CareEvent | null>(null);
  const [expanded, setExpanded] = useState(false);
  const loaded = timeline.data?.pages.flatMap((page) => page.items) ?? [];
  const items = expanded ? loaded : loaded.slice(0, SHOWN_FIRST);
  const soil = useSoilToAsk(plantId);
  const askFeedbackFor = canEdit && soil && !soil.inRow ? soil.event.id : null;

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
        {(timeline.hasNextPage || items.length < loaded.length) && (
          <Center>
            <Button
              variant="default"
              size="xs"
              loading={timeline.isFetchingNextPage}
              onClick={() => {
                if (items.length < loaded.length) setExpanded(true);
                else void timeline.fetchNextPage();
              }}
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
