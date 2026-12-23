import { Anchor, Badge, Button, Group, Stack, Text } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { CareEvent } from "../../api/care";
import { useCareInQueue } from "../../api/careQueue";
import type { Schedule } from "../../api/schedules";
import { useUnits } from "../../lib/useUnits";
import type { CareLevel } from "../plants/glanceText";
import { formatDate } from "../plants/dates";
import { AskSoil } from "./AskSoil";
import { CareEventDialog } from "./CareEventDialog";
import { CareRing } from "./CareRing";
import { CareSteps } from "./CareSteps";
import { useCareSteps } from "./careSteps";
import { CareIcon } from "./icons";
import { IntervalChangeNote } from "./IntervalChangeNote";
import { PutOffDialog } from "./PutOffDialog";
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
  /** Just watered: the watering to ask how the soil was for. */
  askSoil: CareEvent | null;
  onEdit: () => void;
}

/**
 * One kind of care: its ring, when it's due in words (coloured by urgency), how often and why,
 * and a done button named for the care, with rarer actions in a "⋯" menu.
 */
export function ScheduleRow({
  schedule,
  plantName,
  level,
  canEdit,
  askSoil,
  onEdit,
}: ScheduleRowProps) {
  const { t, i18n } = useTranslation();
  const { name } = useCareTypeName();
  const units = useUnits();
  const quick = useQuickLog(schedule.plant_id, plantName);
  // Done while Sunfleck couldn't be reached: not due, nor to be done twice, as on Today.
  const kept = useCareInQueue().some(
    (care) =>
      care.kept &&
      care.careTypeId === schedule.care_type.id &&
      care.plantIds.includes(schedule.plant_id),
  );
  const steps = useCareSteps();
  const [justLogged, setJustLogged] = useState(false);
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
            {kept ? (
              <Badge variant="light" color="gray" tt="none">
                {t("care.waitingToSend")}
              </Badge>
            ) : !schedule.enabled ? (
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
            {/* Apart from each other, so a thumb finds the one it wants. */}
            <Group gap="8px 16px">
              {canEdit ? (
                // Tapping how often it is changes it.
                <Anchor
                  component="button"
                  type="button"
                  size="sm"
                  c="dimmed"
                  td="underline"
                  ta="left"
                  className="sunfleck-text-button"
                  aria-label={`${t("schedules.editTitle", { name: careName })}: ${interval}`}
                  onClick={onEdit}
                >
                  {interval}
                </Anchor>
              ) : (
                <Text size="sm" c="dimmed">
                  {interval}
                </Text>
              )}
              {schedule.interval_days === null && schedule.next_due && schedule.enabled && (
                <Text size="sm" c="dimmed">
                  {t("schedules.next", { date: formatDate(schedule.next_due, i18n.language) })}
                </Text>
              )}
              <WhyToggle
                about={careName}
                shown={steps.isOpen(2)}
                onToggle={() => {
                  steps.toggle(2);
                }}
              />
              {logged && (
                <WhyToggle
                  label={t("schedules.history")}
                  about={careName}
                  shown={steps.isOpen(4)}
                  onToggle={() => {
                    steps.toggle(4);
                  }}
                />
              )}
            </Group>
            {amount && (
              <Text size="sm" c="dimmed">
                <TermText text={amount} />
              </Text>
            )}
            {schedule.change && <IntervalChangeNote change={schedule.change} />}
          </Stack>
        </Group>
        {canEdit && !kept && (
          <Group gap="xs" wrap="nowrap" ml="auto">
            <Button
              radius="xl"
              variant={due !== null && due <= 0 ? "filled" : "light"}
              className="sunfleck-done"
              // A tick on care that isn't due looks as if it's done.
              leftSection={
                due !== null && due <= 0 ? (
                  <IconCheck size={16} />
                ) : (
                  <CareIcon icon={schedule.care_type.icon} size={16} />
                )
              }
              loading={quick.logging(schedule.care_type)}
              onClick={() => {
                setJustLogged(true);
                quick.log(schedule.care_type);
              }}
            >
              {careName}
            </Button>
            <ScheduleMenu
              schedule={schedule}
              plantName={plantName}
              onSkip={() => {
                quick.skip(schedule.care_type);
              }}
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
      {canEdit && askSoil && <AskSoil event={askSoil} reveal={justLogged} />}
      {canEdit && <YourRoutine schedule={schedule} />}
      <CareSteps
        schedule={schedule}
        careName={careName}
        plantName={plantName}
        steps={steps}
        logged={logged}
      />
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
