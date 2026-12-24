import {
  ActionIcon,
  Button,
  Chip,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconPlus, IconX } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { type RoomInput, useAddRooms, useSite } from "../../api/places";
import { ErrorAlert } from "../../components/ErrorAlert";
import { type WindowAnswer, windowOptions } from "./directions";

/** Rooms most homes have, to tap instead of typing. */
const COMMON = ["kitchen", "bedroom", "bathroom", "office", "hallway"] as const;
const MAX_ROOMS = 12;

interface Row {
  key: number;
  name: string;
  direction: WindowAnswer;
}

interface SeveralRoomsDialogProps {
  siteId: number;
  opened: boolean;
  onClose: () => void;
}

/** Several rooms at once, each with which way its window faces: all that a light estimate
 * needs. Keep it on the page while it's closed, so the focus goes back to the button that
 * opened it. */
export function SeveralRoomsDialog({ siteId, opened, onClose }: SeveralRoomsDialogProps) {
  const { t } = useTranslation();
  // Once there's something to lose, only the dialog's own buttons close it: not Escape, nor a
  // tap beside it.
  const [typed, setTyped] = useState(false);
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t("rooms.title")}
      closeOnEscape={!typed}
      closeOnClickOutside={!typed}
      closeButtonProps={{ "aria-label": t("common.close") }}
    >
      {/* Made afresh each time the dialog opens. */}
      <Rooms siteId={siteId} onClose={onClose} onTyped={setTyped} />
    </Modal>
  );
}

/** Rooms without a name are left out. */
function Rooms({
  siteId,
  onClose,
  onTyped,
}: {
  siteId: number;
  onClose: () => void;
  onTyped: (typed: boolean) => void;
}) {
  const { t } = useTranslation();
  const there = useSite(siteId).data?.locations.map((room) => room.name.trim().toLowerCase());
  const add = useAddRooms(siteId);
  const [rows, setRows] = useState<Row[]>(() =>
    [0, 1, 2].map((key) => ({ key, name: "", direction: null })),
  );
  const named = rows.filter((row) => row.name.trim());
  const typed = named.length > 0;
  useEffect(() => {
    onTyped(typed);
    return () => {
      onTyped(false);
    };
  }, [typed, onTyped]);

  const change = (key: number, patch: Partial<Row>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };
  const addRow = (name = "") => {
    setRows((current) => {
      const empty = current.find((row) => !row.name.trim());
      if (name && empty) {
        return current.map((row) => (row.key === empty.key ? { ...row, name } : row));
      }
      const key = Math.max(-1, ...current.map((row) => row.key)) + 1;
      return current.length < MAX_ROOMS ? [...current, { key, name, direction: null }] : current;
    });
  };
  const directions = windowOptions(t);
  const common = COMMON.map((name) => t(`rooms.names.${name}`)).filter(
    (label) => !there?.includes(label.toLowerCase()),
  );

  return (
    <Stack gap="sm">
      <Text size="sm">{t("rooms.intro")}</Text>
      <ErrorAlert error={add.error} />
      <Group gap="xs" aria-label={t("rooms.common")} role="group">
        {common.map((label) => {
          const used = rows.some((row) => row.name.trim() === label);
          return (
            <Chip
              key={label}
              size="xs"
              checked={used}
              disabled={used}
              onChange={() => {
                addRow(label);
              }}
            >
              {label}
            </Chip>
          );
        })}
      </Group>
      {rows.map((row, index) => (
        <Group key={row.key} gap="xs" align="flex-end" wrap="nowrap">
          {/* Side by side where a direction can be read whole, else one below the other. */}
          <Group gap="xs" style={{ flex: 1 }}>
            <TextInput
              style={{ flex: "1 1 7rem" }}
              label={t("rooms.name", { number: index + 1 })}
              value={row.name}
              maxLength={100}
              onChange={(event) => {
                change(row.key, { name: event.currentTarget.value });
              }}
            />
            <Select
              style={{ flex: "1 1 8.25rem" }}
              rightSectionWidth={24}
              label={t("rooms.window")}
              aria-label={`${t("rooms.name", { number: index + 1 })}: ${t("rooms.window")}`}
              placeholder={t("rooms.choose")}
              data={directions}
              allowDeselect={false}
              value={row.direction}
              onChange={(value) => {
                change(row.key, { direction: value as WindowAnswer });
              }}
            />
          </Group>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            aria-label={t("rooms.removeRow", { number: index + 1 })}
            disabled={rows.length === 1}
            onClick={() => {
              setRows((current) => current.filter((other) => other.key !== row.key));
            }}
          >
            <IconX size={16} />
          </ActionIcon>
        </Group>
      ))}
      {rows.length < MAX_ROOMS && (
        <Button
          variant="subtle"
          leftSection={<IconPlus size={14} />}
          style={{ alignSelf: "flex-start" }}
          onClick={() => {
            addRow();
          }}
        >
          {t("rooms.addRow")}
        </Button>
      )}
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button
          disabled={named.length === 0}
          loading={add.isPending}
          onClick={() => {
            const rooms: RoomInput[] = named.map((row) => ({
              name: row.name.trim(),
              kind: "indoor",
              direction: row.direction || null,
            }));
            add.mutate(rooms, {
              onSuccess: () => {
                notifications.show({ message: t("rooms.added", { count: rooms.length }) });
                onClose();
              },
            });
          }}
        >
          {t("rooms.save", { count: named.length })}
        </Button>
      </Group>
    </Stack>
  );
}
