import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import type { CareType } from "../../api/care";
import { useLogCare } from "../../api/careQueue";
import { useErrorMessage } from "../../api/useErrorMessage";
import { useCareTypeName } from "./useCareTypeName";
import { useUndoable } from "./useUndoable";

/** Log care for a plant in one tap, with an undo, and a way to add details or another day. */
export function useQuickLog(plantId: number, plantName: string) {
  const { t } = useTranslation();
  const { done } = useCareTypeName();
  const errorMessage = useErrorMessage();
  const logCare = useLogCare(plantId, plantName);
  const undoable = useUndoable();

  async function log(type: CareType) {
    try {
      const event = await logCare.log({ care_type_id: type.id, notes: "", skipped: false });
      undoable(
        t("care.logged", { action: done(type), plant: plantName }),
        event && [event],
        plantId,
      );
    } catch (error) {
      notifications.show({ color: "red", message: errorMessage(error) });
    }
  }

  return {
    log: (type: CareType) => void log(type),
    /** Whether that care is being logged now. */
    logging: (type: CareType) =>
      logCare.isPending &&
      !logCare.isPaused &&
      logCare.variables.care.body.care_type_id === type.id,
  };
}
