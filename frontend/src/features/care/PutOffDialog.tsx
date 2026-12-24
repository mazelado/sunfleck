import { todayIso } from "../../lib/dates";
import { Button, Chip, Group, Radio, Stack, Text, TextInput } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { formatDate } from "../plants/dates";
import { addDays } from "../today/grouping";
import { useCareTypeName } from "./useCareTypeName";
import { type SnoozableCare, useSnoozeCare } from "./useSnoozeCare";

// The furthest a snooze may go, as the server allows.
const MAX_DAYS = 60;

interface PutOffDialogProps {
  plantName: string;
  /** The plant's care that's due, or will be. */
  care: SnoozableCare[];
  /** The care to start with; the first otherwise. */
  initialId?: number;
  /** The plant's own day, when it's known (it may be in another time zone); else the device's. */
  today?: string;
  /** Leave out "Tomorrow", "In 3 days" and "In a week" where they were just offered. */
  quickChoices?: boolean;
  onClose: () => void;
}

/** Put a plant's care off until a day: so it isn't due, or reminded of, before then. */
export function PutOffDialog({
  plantName,
  care,
  initialId,
  today = todayIso(),
  quickChoices = true,
  onClose,
}: PutOffDialogProps) {
  const { t, i18n } = useTranslation();
  const { name } = useCareTypeName();
  const snooze = useSnoozeCare(plantName);
  const [chosen, setChosen] = useState(String(initialId ?? care[0]?.id ?? ""));
  const [until, setUntil] = useState(addDays(today, 1));
  const item = care.find((each) => String(each.id) === chosen);
  const quick = [
    [addDays(today, 1), t("putOff.tomorrow")],
    [addDays(today, 3), t("putOff.inDays", { count: 3 })],
    [addDays(today, 7), t("putOff.week")],
  ] as const;

  async function handleSave() {
    if (!item) return;
    try {
      await snooze.snooze(item, until);
    } catch {
      return; // shown by the ErrorAlert below
    }
    onClose();
  }

  return (
    <Dialog onClose={onClose} title={t("putOff.title", { plant: plantName })}>
      <Stack gap="md">
        {care.length === 0 ? (
          <Text size="sm">{t("putOff.nothing")}</Text>
        ) : (
          <>
            {care.length > 1 && (
              <Radio.Group label={t("putOff.which")} value={chosen} onChange={setChosen}>
                <Stack gap="xs" mt="xs">
                  {care.map((each) => (
                    <Radio
                      key={each.id}
                      value={String(each.id)}
                      label={
                        each.due_on
                          ? t("putOff.careDue", {
                              care: name(each.care_type),
                              date: formatDate(each.due_on, i18n.language),
                            })
                          : name(each.care_type)
                      }
                    />
                  ))}
                </Stack>
              </Radio.Group>
            )}
            <Stack gap="xs">
              <TextInput
                type="date"
                label={t("putOff.until")}
                description={t("putOff.untilHelp")}
                value={until}
                min={addDays(today, 1)}
                max={addDays(today, MAX_DAYS)}
                onChange={(event) => {
                  setUntil(event.currentTarget.value);
                }}
              />
              {quickChoices && (
                <Group gap={6}>
                  {quick.map(([day, label]) => (
                    <Chip
                      key={day}
                      size="xs"
                      checked={until === day}
                      onChange={() => {
                        setUntil(day);
                      }}
                    >
                      {label}
                    </Chip>
                  ))}
                </Group>
              )}
            </Stack>
          </>
        )}
        <ErrorAlert error={snooze.error} />
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          {care.length > 0 && (
            <Button
              onClick={() => void handleSave()}
              loading={snooze.isPending}
              disabled={!item || !until}
            >
              {t("putOff.save")}
            </Button>
          )}
        </Group>
      </Stack>
    </Dialog>
  );
}
