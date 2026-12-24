import { Avatar, Group, Paper, Stack, Text } from "@mantine/core";
import { IconNote, IconPlant2 } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { Feedback } from "../../api/care";
import type { SitterTask } from "../../api/sitters";
import { waterVolume, type UnitSystem } from "../../lib/units";
import { CareIcon } from "../care/icons";
import { useCareTypeName } from "../care/useCareTypeName";
import type { Logged } from "./logged";
import { SitterTaskActions } from "./SitterTaskActions";

interface SitterTaskCardProps {
  task: SitterTask;
  today: string;
  units: UnitSystem;
  logged: Logged | undefined;
  /** Whether what was logged can still be taken back. */
  canUndo: boolean;
  busy: boolean;
  onLog: (skipped: boolean, feedback: Feedback | null) => void;
  onUndo: () => void;
}

/**
 * One plant's care for a sitter: its photo, name and room, the care and how much water, when
 * it was last done, the household's note, and Done or Skip. Watering asks how the soil was
 * first, and "still wet" skips it. Once logged, it says so, with Undo for a few minutes.
 */
export function SitterTaskCard(props: SitterTaskCardProps) {
  const { task, today, units, logged, canUndo, busy, onLog, onUndo } = props;
  const { t, i18n } = useTranslation();
  const careName = useCareTypeName();
  const { plant, care_type: care } = task;
  const amount = task.water_ml ? waterVolume(task.water_ml / 1000, units) : null;
  const daysAgo = task.last_done_on
    ? Math.round((Date.parse(today) - Date.parse(task.last_done_on)) / 86_400_000)
    : null;
  const when =
    daysAgo === null
      ? null
      : new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" }).format(-daysAgo, "day");

  return (
    <Paper withBorder radius="lg" p="md">
      <Stack gap="sm">
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <Avatar src={plant.cover_thumbnail_url} radius="md" size="lg" color="leaf" alt="">
            <IconPlant2 size={24} />
          </Avatar>
          <Stack gap={2} miw={0}>
            <Text fw={700} style={{ overflowWrap: "anywhere" }}>
              {plant.nickname}
            </Text>
            {plant.location && (
              <Text size="sm" c="dimmed">
                {plant.location}
              </Text>
            )}
            <Group gap={6} wrap="nowrap">
              <CareIcon icon={care.icon} size={16} />
              <Text size="sm">
                {amount
                  ? t("sitter.careWithAmount", {
                      care: careName.name(care),
                      amount: t(`amounts.${amount.unit}`, {
                        value: new Intl.NumberFormat(i18n.language).format(amount.value),
                        count: amount.value,
                      }),
                    })
                  : careName.name(care)}
              </Text>
            </Group>
            <Text size="xs" c="dimmed">
              {when
                ? t("sitter.lastDone", { care: careName.done(care), when })
                : t("sitter.neverDone")}
            </Text>
          </Stack>
        </Group>
        {plant.sitter_note && (
          <Group gap={6} wrap="nowrap" align="flex-start">
            <IconNote size={16} aria-hidden style={{ flexShrink: 0 }} />
            <Text size="sm" fs="italic" miw={0} style={{ overflowWrap: "anywhere" }}>
              {plant.sitter_note}
            </Text>
          </Group>
        )}
        <SitterTaskActions
          watering={care.counts_as_watering}
          plant={plant.nickname}
          careName={careName.name(care)}
          careDone={careName.done(care)}
          logged={logged}
          canUndo={canUndo}
          busy={busy}
          onLog={onLog}
          onUndo={onUndo}
        />
      </Stack>
    </Paper>
  );
}
