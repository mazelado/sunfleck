import { Menu, Text } from "@mantine/core";
import { IconAlarmSnooze, IconCalendarEvent, IconPlayerSkipForward } from "@tabler/icons-react";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";

import type { Task } from "../../api/today";
import { useCareTypeName } from "../care/useCareTypeName";
import { useSnoozeCare } from "../care/useSnoozeCare";
import { formatDate } from "../plants/dates";
import { addDays, plantTodayOf } from "./grouping";
import { LaterButton } from "./LaterButton";

export interface LaterMenuProps {
  task: Task;
  /** Its button, to give focus back to. */
  buttonRef: RefObject<HTMLButtonElement | null>;
  onSkip: () => void;
  /** Put it off until a day chosen in a dialog. */
  onPutOff: () => void;
}

/**
 * The "Later" menu itself: snooze (tomorrow, 3 days, a week, a day), or skip this time. It opens as soon as it's shown: `LaterMenu` shows it on the first tap.
 */
export function LaterOptions({ task, buttonRef, onSkip, onPutOff }: LaterMenuProps) {
  const { t, i18n } = useTranslation();
  const { name } = useCareTypeName();
  const { trySnooze } = useSnoozeCare(task.plant.nickname);
  const labels = { care: name(task.care_type), plant: task.plant.nickname };
  // The plant's own today (it may be in another time zone).
  const plantToday = plantTodayOf(task);
  // Only snoozes that put the care off: care due on Friday can't be snoozed until tomorrow.
  const snoozeOptions = (
    [
      [1, t("today.snoozeTomorrow")],
      [3, t("today.snoozeDays", { count: 3 })],
      [7, t("today.snoozeWeek")],
    ] as const
  )
    .map(([days, label]) => [addDays(plantToday, days), label] as const)
    .filter(([until]) => until > task.due_on);

  const snoozeUntil = (until: string | null) => {
    trySnooze({ ...task, id: task.schedule_id }, until);
  };

  return (
    <Menu
      position="bottom-end"
      width={220}
      defaultOpened
      // Mantine gives focus back to what had it when the menu opened: here the button before the
      // menu was built, which is gone. Give it to the button that replaced it.
      returnFocus={false}
      onClose={() => buttonRef.current?.focus()}
    >
      <Menu.Target>
        <LaterButton ref={buttonRef} label={t("today.more", labels)} />
      </Menu.Target>
      <Menu.Dropdown>
        {snoozeOptions.map(([until, label]) => (
          <Menu.Item
            key={until}
            leftSection={<IconAlarmSnooze size={16} />}
            onClick={() => {
              snoozeUntil(until);
            }}
          >
            {label}
          </Menu.Item>
        ))}
        <Menu.Item leftSection={<IconCalendarEvent size={16} />} onClick={onPutOff}>
          {t("today.snoozeUntilDay")}
        </Menu.Item>
        {task.snoozed_until && (
          <Menu.Item
            onClick={() => {
              snoozeUntil(null);
            }}
          >
            {t("today.unsnooze")}
          </Menu.Item>
        )}
        <Menu.Divider />
        <Menu.Item leftSection={<IconPlayerSkipForward size={16} />} onClick={onSkip}>
          {t("today.skip")}
          {task.interval_days !== null && (
            <Text size="xs" c="dimmed">
              {t("today.skipNext", {
                date: formatDate(addDays(plantToday, task.interval_days), i18n.language),
              })}
            </Text>
          )}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
