import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Schedule } from "../../api/schedules";
import { useUnits } from "../../lib/useUnits";
import type { CareLevel } from "../plants/glanceText";
import { formatDate } from "../plants/dates";
import { CareEventDialog } from "./CareEventDialog";
import { CareRing } from "./CareRing";
import { FactorList } from "./FactorList";
import { IntervalChangeNote } from "./IntervalChangeNote";
import { PutOffDialog } from "./PutOffDialog";
import { ScheduleHistory } from "./ScheduleHistory";
import { ScheduleMenu } from "./ScheduleMenu";
import { daysUntil, describeDue, describeInterval, describeWaterAmount } from "./scheduleText";
import { urgency, URGENCY_TEXT } from "./urgency";
import { useCareTypeName } from "./useCareTypeName";
import { useQuickLog } from "./useQuickLog";
import { WhyToggle } from "./WhyToggle";
import { YourRoutine } from "./YourRoutine";
import { TermText } from "../glossary/TermText";

interface ScheduleRowProps {
  schedule: Schedule;
  plantName: string;
  level?: CareLevel | null;
  canEdit: boolean;
  onEdit: () => void;
}

/**
 * One kind of care: its ring, when it's due in words (coloured by urgency), how often and why,
 * and a done button named for the care, with rarer actions in a "⋯" menu.
 */
export function ScheduleRow({ schedule, plantName, level, canEdit, onEdit }: ScheduleRowProps) {
  const { t, i18n } = useTranslation();
  const { name } = useCareTypeName();
  const units = useUnits();
  const quick = useQuickLog(schedule.plant_id, plantName);
  const [showWhy, setShowWhy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [dialog, setDialog] = useState<"putOff" | "details" | null>(null);
  const careName = name(schedule.care_type);
  const due = schedule.enabled && schedule.due_on !== null ? daysUntil(schedule.due_on) : null;
  const interval = describeInterval(schedule, t);
  const amount =
    schedule.interval_days === null
      ? null
      : describeWaterAmount(schedule.factors, { t, locale: i18n.language, units });
  // Its history, once there's some: until the care is first logged, there's nothing to show.
  const logged = !schedule.factors.some((factor) => factor.code === "not_logged");

  return (
    <Stack gap={4}>
      {/* The text asks for 16rem so that on a phone every row puts its buttons on a line of
          their own, whether its menu says "Later" or "⋯": at 12rem, only the narrower "⋯" fit
          beside the text, so the buttons moved when care fell due. */}
      <Group justify="space-between" wrap="wrap" align="flex-start" gap="sm">
        <Group gap="sm" wrap="nowrap" align="flex-start" miw={0} style={{ flex: "1 1 16rem" }}>
          <CareRing schedule={schedule} level={level} />
          <Stack gap={2} miw={0}>
            <Text fw={600}>{careName}</Text>
            {!schedule.enabled ? (
              <Text size="sm" c="dimmed">
                {t("schedules.paused")}
              </Text>
            ) : (
              schedule.due_on !== null &&
              due !== null && (
                <Text size="sm" fw={due <= 0 ? 600 : 400} c={URGENCY_TEXT[urgency(due)]}>
                  {describeDue(schedule.due_on, t, i18n.language)}
                </Text>
              )
            )}
            <Text size="sm" c="dimmed">
              {canEdit ? (
                // Tapping how often it is changes it.
                <Anchor
                  component="button"
                  type="button"
                  size="sm"
                  c="dimmed"
                  td="underline"
                  ta="left"
                  aria-label={`${t("schedules.editTitle", { name: careName })}: ${interval}`}
                  onClick={onEdit}
                >
                  {interval}
                </Anchor>
              ) : (
                interval
              )}
              {schedule.interval_days === null && schedule.next_due && schedule.enabled && (
                <>
                  {" "}
                  · {t("schedules.next", { date: formatDate(schedule.next_due, i18n.language) })}
                </>
              )}{" "}
              · <WhyToggle shown={showWhy} onToggle={setShowWhy} />
              {logged && (
                <>
                  {" "}
                  ·{" "}
                  <WhyToggle
                    label={t("schedules.history")}
                    shown={showHistory}
                    onToggle={setShowHistory}
                  />
                </>
              )}
            </Text>
            {amount && (
              <Text size="sm" c="dimmed">
                <TermText text={amount} />
              </Text>
            )}
            {schedule.change && <IntervalChangeNote change={schedule.change} />}
          </Stack>
        </Group>
        {canEdit && (
          <Group gap="xs" wrap="nowrap" ml="auto">
            <Button
              radius="xl"
              variant={due !== null && due <= 0 ? "filled" : "light"}
              className="sunfleck-done"
              leftSection={<IconCheck size={16} />}
              loading={quick.logging(schedule.care_type)}
              onClick={() => {
                quick.log(schedule.care_type);
              }}
            >
              {careName}
            </Button>
            <ScheduleMenu
              schedule={schedule}
              plantName={plantName}
              onPutOff={() => {
                setDialog("putOff");
              }}
              onChange={onEdit}
              onLogWithDetails={() => {
                setDialog("details");
              }}
            />
          </Group>
        )}
      </Group>
      {canEdit && <YourRoutine schedule={schedule} />}
      {showWhy && (
        <FactorList
          factors={schedule.factors}
          label={t("schedules.whyTitle", { name: careName })}
        />
      )}
      {showHistory && (
        <ScheduleHistory
          schedule={schedule}
          label={t("schedules.historyTitle", { name: careName })}
        />
      )}
      {dialog === "putOff" && (
        <PutOffDialog
          plantName={plantName}
          care={[schedule]}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
      {dialog === "details" && (
        <CareEventDialog
          plantId={schedule.plant_id}
          careTypeId={schedule.care_type.id}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
    </Stack>
  );
}
