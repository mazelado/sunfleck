import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import type { CareType } from "../../api/care";
import { useSnooze } from "../../api/today";
import { useErrorMessage } from "../../api/useErrorMessage";
import { showUndo } from "../../components/showUndo";
import { todayIso } from "../../lib/dates";
import { formatDate } from "../plants/dates";
import { useCareTypeName } from "./useCareTypeName";

/** Care that can be snoozed: a schedule, from a plant's page or from Today. */
export interface SnoozableCare {
  /** The schedule's id. */
  id: number;
  care_type: CareType;
  /** When it's due, after any snooze; none when it isn't due. */
  due_on: string | null;
  snoozed_until: string | null;
}

/**
 * Snooze a plant's care until a day, or with null, stop snoozing it; then say so, with an Undo
 * that puts back what was there before. `snooze` throws when it can't; `trySnooze` says why.
 */
export function useSnoozeCare(plantName: string) {
  const { t, i18n } = useTranslation();
  const { name } = useCareTypeName();
  const errorMessage = useErrorMessage();
  const mutation = useSnooze();

  const showError = (error: unknown) => {
    notifications.show({ color: "red", message: errorMessage(error) });
  };

  async function snooze(care: SnoozableCare, until: string | null) {
    await mutation.mutateAsync({ scheduleId: care.id, until });
    // A snooze that's over can't be set again, and no longer changes anything.
    const before =
      care.snoozed_until && care.snoozed_until > todayIso() ? care.snoozed_until : null;
    showUndo(
      until
        ? t("today.snoozedUntil", {
            care: name(care.care_type),
            plant: plantName,
            date: formatDate(until, i18n.language),
          })
        : t("today.unsnoozed"),
      t("care.undo"),
      () => {
        mutation.mutateAsync({ scheduleId: care.id, until: before }).then(() => {
          notifications.show({ message: t("care.snoozeUndone") });
        }, showError);
      },
    );
  }

  return {
    snooze,
    trySnooze: (care: SnoozableCare, until: string | null) => {
      snooze(care, until).catch(showError);
    },
    isPending: mutation.isPending,
    error: mutation.error,
  };
}
