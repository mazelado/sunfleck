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
import { IconPlus, IconX } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type RoomInput, useAddRooms } from "../../api/places";
import { ErrorAlert } from "../../components/ErrorAlert";

const DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
type Direction = (typeof DIRECTIONS)[number];
/** Rooms most homes have, to tap instead of typing. */
const COMMON = ["kitchen", "bedroom", "bathroom", "office", "hallway"] as const;
const MAX_ROOMS = 12;

interface Row {
  key: number;
  name: string;
  direction: Direction | null;
}

/** Several rooms at once, each with which way its window faces: all that a light estimate
 * needs. Rooms without a name are left out. */
export function SeveralRoomsDialog({ siteId, onClose }: { siteId: number; onClose: () => void }) {
  const { t } = useTranslation();
  const add = useAddRooms(siteId);
  const [rows, setRows] = useState<Row[]>(() =>
    [0, 1, 2].map((key) => ({ key, name: "", direction: null })),
  );
  const named = rows.filter((row) => row.name.trim());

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
  const directions = [
    { value: "", label: t("rooms.noWindow") },
    ...DIRECTIONS.map((direction) => ({
      value: direction,
      label: t("rooms.facing", { direction: t(`directions.${direction}`) }),
    })),
  ];

  return (
    <Modal opened onClose={onClose} title={t("rooms.title")}>
      <Stack gap="sm">
        <Text size="sm">{t("rooms.intro")}</Text>
        <ErrorAlert error={add.error} />
        <Group gap="xs" aria-label={t("rooms.common")} role="group">
          {COMMON.map((name) => {
            const label = t(`rooms.names.${name}`);
            const used = rows.some((row) => row.name.trim() === label);
            return (
              <Chip
                key={name}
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
            <TextInput
              style={{ flex: 1 }}
              label={t("rooms.name", { number: index + 1 })}
              value={row.name}
              maxLength={100}
              onChange={(event) => {
                change(row.key, { name: event.currentTarget.value });
              }}
            />
            <Select
              style={{ flex: 1 }}
              label={t("rooms.window", { number: index + 1 })}
              data={directions}
              allowDeselect={false}
              value={row.direction ?? ""}
              onChange={(value) => {
                change(row.key, { direction: (value || null) as Direction | null });
              }}
            />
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
                direction: row.direction,
              }));
              add.mutate(rooms, { onSuccess: onClose });
            }}
          >
            {t("rooms.save", { count: named.length })}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
