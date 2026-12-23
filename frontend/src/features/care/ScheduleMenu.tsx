import { todayIso } from "../../lib/dates";
import { ActionIcon, Button, Menu } from "@mantine/core";
import {
  IconAlarmSnooze,
  IconCalendarEvent,
  IconDots,
  IconListDetails,
  IconPencil,
  IconPlayerSkipForward,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { Schedule } from "../../api/schedules";
import { addDays } from "../today/grouping";
import { useCareTypeName } from "./useCareTypeName";
import { useSnoozeCare } from "./useSnoozeCare";

interface ScheduleMenuProps {
  schedule: Schedule;
  plantName: string;
  onSkip: () => void;
  onPutOff: () => void;
  onChange: () => void;
  onLogWithDetails: () => void;
}

/** A schedule's rarer actions: skip it this time, snooze it (in one tap, or to a day), change
 * it, log details. */
export function ScheduleMenu({
  schedule,
  plantName,
  onSkip,
  onPutOff,
  onChange,
  onLogWithDetails,
}: ScheduleMenuProps) {
  const { t } = useTranslation();
  const { name } = useCareTypeName();
  const { trySnooze } = useSnoozeCare(plantName);
  const care = name(schedule.care_type);
  const today = todayIso();
  const canPutOff = schedule.enabled && schedule.due_on !== null;
  // From today when it's due, else from when it's due, so each choice puts it off.
  const notYetDue = schedule.due_on !== null && schedule.due_on > today;
  const base = notYetDue && schedule.due_on ? schedule.due_on : today;
  const quick = [
    [addDays(base, 1), notYetDue ? t("putOff.later", { count: 1 }) : t("putOff.tomorrow")],
    [
      addDays(base, 3),
      notYetDue ? t("putOff.later", { count: 3 }) : t("putOff.inDays", { count: 3 }),
    ],
    [addDays(base, 7), notYetDue ? t("putOff.weekLater") : t("putOff.week")],
  ] as const;

  return (
    <Menu position="bottom-end" width={230}>
      <Menu.Target>
        {/* Care that's due says what the menu is for: in the usability test, putting it off
            was looked for under Add a schedule and the care plans, not behind "⋯". */}
        {canPutOff && !notYetDue ? (
          <Button
            variant="default"
            radius="xl"
            px="sm"
            leftSection={<IconAlarmSnooze size={16} />}
            aria-label={t("schedules.putOffMenu", { name: care })}
          >
            {t("schedules.putOffButton")}
          </Button>
        ) : (
          <ActionIcon
            variant="default"
            size="input-sm"
            radius="xl"
            aria-label={t("schedules.menu", { name: care })}
          >
            <IconDots size={18} />
          </ActionIcon>
        )}
      </Menu.Target>
      <Menu.Dropdown>
        {canPutOff && (
          <>
            <Menu.Item leftSection={<IconPlayerSkipForward size={16} />} onClick={onSkip}>
              {t("today.skip")}
            </Menu.Item>
            <Menu.Label>{t("putOff.label")}</Menu.Label>
            {quick.map(([until, label]) => (
              <Menu.Item
                key={until}
                leftSection={<IconAlarmSnooze size={16} />}
                onClick={() => {
                  trySnooze(schedule, until);
                }}
              >
                {label}
              </Menu.Item>
            ))}
            <Menu.Item leftSection={<IconCalendarEvent size={16} />} onClick={onPutOff}>
              {t("putOff.anotherDay")}
            </Menu.Item>
            {schedule.snoozed_until === schedule.due_on && (
              <Menu.Item
                onClick={() => {
                  trySnooze(schedule, null);
                }}
              >
                {t("today.unsnooze")}
              </Menu.Item>
            )}
            <Menu.Divider />
          </>
        )}
        <Menu.Item leftSection={<IconPencil size={16} />} onClick={onChange}>
          {t("schedules.change")}
        </Menu.Item>
        <Menu.Item leftSection={<IconListDetails size={16} />} onClick={onLogWithDetails}>
          {t("care.logWithDetails")}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
