import { Button, Group, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { type CareEvent, useDeleteCareEvent } from "../../api/care";
import type { KeptForLater } from "../../api/careQueue";
import { takeBackCare } from "../../api/keptCare";
import { useErrorMessage } from "../../api/useErrorMessage";
import { showUndo, WITH_UNDO_MS } from "../../components/showUndo";
import { AskSoil } from "./AskSoil";
import { openCareDetails, openSoilCheck } from "./careDetails";

/** Longer with a question in it: time to look at the soil. */
const WITH_QUESTION_MS = 12_000;

// The last message, made short (with its Undo) when the next one comes. The one before it goes, so
// they don't pile up over the care still to do.
let last: { id: string; shorten?: () => void } | null = null;
let older: string | null = null;

function makeRoom() {
  if (older) notifications.hide(older);
  last?.shorten?.();
  older = last?.id ?? null;
  last = null;
}

interface UndoableOptions {
  /** Care logged in one tap for one plant: also offer adding details or another day. In the
   * usability test, people logged yesterday's watering as today, or left out how much. */
  plantId?: number;
  /** After watering, ask how the soil was: Sunfleck learns from it. Pass the plants' names by
   * id. Not where the page itself asks. */
  askSoil?: Map<number, string>;
  /** Called once it's undone. */
  onUndone?: () => void;
}

/**
 * Undo for care just logged: deletes the events again, or takes back care kept to send later.
 */
export function useUndoable() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const deleteEvent = useDeleteCareEvent();
  const errorMessage = useErrorMessage();
  return function undoable(
    message: string,
    logged: CareEvent | CareEvent[] | KeptForLater,
    { plantId, askSoil, onUndone }: UndoableOptions = {},
  ) {
    makeRoom();
    const sayUndone = () => notifications.show({ message: t("care.undone", { what: message }) });
    if ("kept" in logged) {
      const id = showUndo(`${message}. ${t("care.kept")}`, t("care.undo"), () => {
        if (takeBackCare(queryClient, logged.kept)) sayUndone();
        else notifications.show({ color: "red", message: t("care.alreadySent") });
      });
      last = { id };
      return;
    }
    const events = Array.isArray(logged) ? logged : [logged];
    const id = `care-${events.map((event) => String(event.id)).join("-")}`;
    const [only] = events;
    const undo = async () => {
      const results = await Promise.allSettled(
        events.map((event) => deleteEvent.mutateAsync(event.id)),
      );
      const failed = results.find((result) => result.status === "rejected");
      if (!failed) {
        onUndone?.();
        sayUndone();
        return;
      }
      // Still logged: say why, and offer Undo again for what's left.
      undoable(
        message,
        events.filter((_, index) => results[index]?.status === "rejected"),
        { plantId, askSoil, onUndone },
      );
      notifications.show({ color: "red", message: errorMessage(failed.reason) });
    };
    const details = plantId !== undefined && events.length === 1 && only && !only.skipped;
    const ask = askSoil && only?.care_type.counts_as_watering && !only.skipped;
    if (!details && !ask) {
      last = { id: showUndo(message, t("care.undo"), () => void undo()) };
      return;
    }
    const close = () => {
      notifications.hide(id);
    };
    last = {
      id,
      shorten: () => {
        showUndo(message, t("care.undo"), () => void undo(), id);
      },
    };
    notifications.show({
      id,
      autoClose: ask ? WITH_QUESTION_MS : WITH_UNDO_MS,
      message: (
        <Stack gap={4}>
          <Text size="sm">{message}</Text>
          {ask && events.length === 1 && <AskSoil event={only} onAnswered={close} />}
          <Group gap="xs" wrap="wrap">
            {ask && events.length > 1 && (
              <Button
                size="compact-sm"
                variant="light"
                onClick={() => {
                  close();
                  openSoilCheck(events, askSoil);
                }}
              >
                {t("care.howWasSoil")}
              </Button>
            )}
            {details && (
              <Button
                size="compact-sm"
                variant="light"
                onClick={() => {
                  close();
                  openCareDetails(plantId, only);
                }}
              >
                {t("care.logWithDetails")}
              </Button>
            )}
            <Button
              size="compact-sm"
              variant="subtle"
              onClick={() => {
                close();
                void undo();
              }}
            >
              {t("care.undo")}
            </Button>
          </Group>
        </Stack>
      ),
    });
  };
}
