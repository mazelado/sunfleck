import { ActionIcon, Anchor, Badge, Box, Group, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconCheck } from "@tabler/icons-react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type CareInQueue, useLogCare } from "../../api/careQueue";
import { type Task } from "../../api/today";
import { useErrorMessage } from "../../api/useErrorMessage";
import { isSecondTap } from "../../lib/isSecondTap";
import { waterVolume } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { CareIcon } from "../care/icons";
import { PutOffDialog } from "../care/PutOffDialog";
import { urgency, URGENCY_TEXT } from "../care/urgency";
import { useCareTypeName } from "../care/useCareTypeName";
import { useUndoable } from "../care/useUndoable";
import { PlantImage } from "../plants/PlantImage";
import { focusNextRow } from "./focusNextRow";
import { plantTodayOf } from "./grouping";
import { LaterMenu } from "./LaterMenu";

interface TaskRowProps {
  task: Task;
  canEdit: boolean;
  /** This care, logged and not sent yet: kept to send later, or being sent. */
  queued?: CareInQueue;
}

/** One plant's care: its photo and name, when it's due, done, and "Later" (snooze or skip). */
export function TaskRow({ task, canEdit, queued }: TaskRowProps) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const { name, done } = useCareTypeName();
  const errorMessage = useErrorMessage();
  const logCare = useLogCare(task.plant.id, task.plant.nickname);
  const undoable = useUndoable();
  const [puttingOff, setPuttingOff] = useState(false);
  // Done or skipped: the row fades and folds away before the list drops it, so the rows below
  // don't jump under the thumb.
  const [leaving, setLeaving] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const later = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const element = row.current;
    return () => {
      focusNextRow(element);
    };
  }, []);
  const care = name(task.care_type);
  const amount = task.water_ml ? waterVolume(task.water_ml / 1000, units) : null;
  const plantPage = `/plants/${String(task.plant.id)}`;
  const labels = { care, plant: task.plant.nickname };
  async function log(skipped: boolean) {
    setLeaving(true);
    focusNextRow(row.current);
    try {
      const logged = await logCare.log({ care_type_id: task.care_type.id, notes: "", skipped });
      undoable(
        skipped
          ? t("today.skipped", labels)
          : t("care.logged", { action: done(task.care_type), plant: task.plant.nickname }),
        logged,
        {
          plantId: task.plant.id,
          askSoil: new Map([[task.plant.id, task.plant.nickname]]),
          // Undone before the list was loaded again: this row is still here, folded away.
          onUndone: () => {
            setLeaving(false);
          },
        },
      );
      // Kept to send later, its row stays, and is as before if that's undone.
      if ("kept" in logged) setLeaving(false);
    } catch (error) {
      setLeaving(false);
      notifications.show({ color: "red", message: errorMessage(error) });
    }
  }

  let status: ReactNode = null;
  if (queued) {
    // Done: no longer due.
  } else if (task.snoozed_until && task.snoozed_until === task.due_on) {
    status = (
      <Badge variant="light" color="gray" tt="none" size="sm">
        {t("today.snoozed")}
      </Badge>
    );
  } else if (task.days_until <= 0) {
    status = (
      <Text span size="sm" fw={600} c={URGENCY_TEXT[urgency(task.days_until)]}>
        {task.days_until < 0
          ? t("today.overdue", { count: -task.days_until })
          : t("today.dueToday")}
      </Text>
    );
  }

  return (
    // Kept to send later, it stays, marked: it's done, but Sunfleck doesn't know yet.
    <li
      ref={row}
      className="sunfleck-task"
      data-leaving={((leaving || queued) && !queued?.kept) || undefined}
    >
      <Group gap="8px 12px">
        <Group gap="sm" wrap="nowrap" className="sunfleck-task-plant">
          {/* The photo opens the plant too; for the keyboard and screen readers, its name does. */}
          <Box
            component={Link}
            to={plantPage}
            tabIndex={-1}
            aria-hidden
            w={44}
            style={{ flexShrink: 0 }}
          >
            <PlantImage src={task.plant.cover_thumbnail_url} alt="" height={44} radius="md" />
          </Box>
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Anchor component={Link} to={plantPage} fw={500} c="inherit">
              {task.plant.nickname}
            </Anchor>
            <Group gap={6} wrap="wrap" style={{ rowGap: 0 }}>
              <Group gap={6} wrap="nowrap">
                <CareIcon icon={task.care_type.icon} size={14} />
                <Text span size="sm">
                  {amount
                    ? t("sitter.careWithAmount", {
                        care,
                        amount: t(`amounts.${amount.unit}`, {
                          value: new Intl.NumberFormat(i18n.language).format(amount.value),
                          count: amount.value,
                        }),
                      })
                    : care}
                </Text>
              </Group>
              {status}
            </Group>
          </Stack>
        </Group>
        {queued?.kept ? (
          <Badge variant="light" color="gray" tt="none" ml="auto" style={{ flexShrink: 0 }}>
            {t("care.waitingToSend")}
          </Badge>
        ) : (
          canEdit && (
            <Group gap={4} wrap="nowrap" ml="auto" style={{ flexShrink: 0 }}>
              <ActionIcon
                size="xl"
                radius="xl"
                // Care that's due stands out; care coming up can be done early, more quietly.
                variant={task.days_until <= 0 ? "filled" : "light"}
                className="sunfleck-done"
                aria-label={t("today.done", labels)}
                loading={(logCare.isPending && !logCare.isPaused) || Boolean(queued)}
                onClick={(event) => {
                  if (!isSecondTap(event)) void log(false);
                }}
              >
                <IconCheck size={22} />
              </ActionIcon>
              <LaterMenu
                task={task}
                buttonRef={later}
                onSkip={() => void log(true)}
                onPutOff={() => {
                  setPuttingOff(true);
                }}
              />
            </Group>
          )
        )}
        {puttingOff && (
          <PutOffDialog
            plantName={task.plant.nickname}
            care={[{ ...task, id: task.schedule_id }]}
            today={plantTodayOf(task)}
            quickChoices={false}
            onClose={() => {
              setPuttingOff(false);
              later.current?.focus();
            }}
          />
        )}
      </Group>
    </li>
  );
}
