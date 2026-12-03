import { ActionIcon, Badge, Chip, Group, Menu, Stack, Text, ThemeIcon } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconDots, IconPencil, IconTrash } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import {
  type CareEvent,
  eventInput,
  FEEDBACK,
  useDeleteCareEvent,
  useUpdateCareEvent,
} from "../../api/care";
import { ErrorAlert } from "../../components/ErrorAlert";
import { PersonAvatar } from "../../components/PersonAvatar";
import { waterFromMl } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { FertilizedBadge } from "../fertilizers/FertilizedBadge";
import { CareIcon } from "./icons";
import { TimelineWhen } from "./TimelineWhen";
import { useCareTypeName } from "./useCareTypeName";
import { wateredWhen } from "./wateredWhen";

interface TimelineCareEntryProps {
  event: CareEvent;
  canEdit: boolean;
  askFeedback: boolean;
  onEdit: (event: CareEvent) => void;
}

/** One care event in a plant's history, with its menu, and the soil question on the latest watering. */
export function TimelineCareEntry({ event, canEdit, askFeedback, onEdit }: TimelineCareEntryProps) {
  const { t, i18n } = useTranslation();
  const { done } = useCareTypeName();
  const deleteEvent = useDeleteCareEvent();
  const updateEvent = useUpdateCareEvent();
  const units = useUnits();
  const action = done(event.care_type);
  const given = event.amount_ml ? waterFromMl(event.amount_ml, units) : null;

  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <ThemeIcon variant="light" radius="xl" size="lg" color={event.skipped ? "gray" : "leaf"}>
        <CareIcon icon={event.care_type.icon} />
      </ThemeIcon>
      <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
        <Group gap={6}>
          <Text fw={500} td={event.skipped ? "line-through" : undefined}>
            {action}
          </Text>
          {event.skipped && (
            <Badge size="sm" variant="light" color="gray">
              {t("care.skipped")}
            </Badge>
          )}
          {event.estimated && (
            <Badge size="sm" variant="light" color="gray" tt="none">
              {t("care.estimated")}
            </Badge>
          )}
          {event.feedback && (
            <Badge
              size="sm"
              variant="light"
              color={event.feedback === "just_right" ? "leaf" : "yellow"}
            >
              {t("care.soil", { feedback: t(`care.feedback.${event.feedback}`) })}
            </Badge>
          )}
          <FertilizedBadge event={event} />
          {given && (
            <Badge size="sm" variant="light" color="blue" tt="none">
              {t("care.gave", {
                amount: t(`amounts.${given.unit}`, {
                  value: new Intl.NumberFormat(i18n.language).format(given.value),
                  count: given.value,
                }),
              })}
            </Badge>
          )}
        </Group>
        <Group gap={6}>
          <TimelineWhen at={event.performed_at} />
          {event.performed_by && (
            <Group gap={4} wrap="nowrap">
              <Text size="xs" c="dimmed">
                ·
              </Text>
              <PersonAvatar url={event.performed_by.avatar_url} size={18} />
              <Text size="xs" c="dimmed">
                {t("care.by", { name: event.performed_by.display_name })}
              </Text>
            </Group>
          )}
          {event.sitter_name && (
            <Text size="xs" c="dimmed">
              · {t("care.bySitter", { name: event.sitter_name })}
            </Text>
          )}
        </Group>
        {event.notes && (
          <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
            {event.notes}
          </Text>
        )}
        {askFeedback && (
          <Stack gap={4} mt={4}>
            <Text size="xs" c="dimmed" id={`soil-${String(event.id)}`}>
              {t("care.howWasSoilWhen", {
                when: wateredWhen(event.performed_at, t, i18n.language),
              })}
            </Text>
            <Group gap={6} role="group" aria-labelledby={`soil-${String(event.id)}`}>
              {FEEDBACK.map((feedback) => (
                <Chip
                  key={feedback}
                  size="xs"
                  checked={false}
                  disabled={updateEvent.isPending}
                  onChange={() => {
                    updateEvent.mutate({ id: event.id, body: { ...eventInput(event), feedback } });
                  }}
                >
                  {t(`care.feedback.${feedback}`)}
                </Chip>
              ))}
            </Group>
          </Stack>
        )}
        <ErrorAlert error={updateEvent.error ?? deleteEvent.error} />
      </Stack>
      {canEdit && (
        <Menu position="bottom-end">
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" aria-label={t("care.eventMenu", { action })}>
              <IconDots size={18} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              leftSection={<IconPencil size={16} />}
              onClick={() => {
                onEdit(event);
              }}
            >
              {t("care.editEvent")}
            </Menu.Item>
            <Menu.Item
              color="red"
              leftSection={<IconTrash size={16} />}
              onClick={() => {
                deleteEvent.mutate(event.id, {
                  onSuccess: () => notifications.show({ message: t("care.eventDeleted") }),
                });
              }}
            >
              {t("care.deleteEvent")}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      )}
    </Group>
  );
}
