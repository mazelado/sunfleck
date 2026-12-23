import { Button, Group, Stack, Textarea } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  type FindingResponseInput,
  useBringFindingBack,
  useRespondToFinding,
} from "../../api/findings";
import { useErrorMessage } from "../../api/useErrorMessage";
import { ErrorAlert } from "../../components/ErrorAlert";
import { showUndo } from "../../components/showUndo";

/** "I tried this" (with a note, if you like) or "Put aside" for a finding. */
export function FindingActions({
  plantId,
  code,
  title,
}: {
  plantId: number;
  code: FindingResponseInput["code"];
  title: string;
}) {
  const { t } = useTranslation();
  const respond = useRespondToFinding(plantId);
  const bringBack = useBringFindingBack(plantId);
  const errorMessage = useErrorMessage();
  const undo = () => {
    bringBack.mutateAsync(code).catch((error: unknown) => {
      notifications.show({ color: "red", message: errorMessage(error) });
    });
  };
  const [noting, setNoting] = useState(false);
  // Closing the note gives focus back to the button that opened it.
  const [noted, setNoted] = useState(false);
  const [note, setNote] = useState("");
  // Awaited, not `mutate`'s own callbacks: putting a finding aside takes this off the page.
  const send = async (kind: FindingResponseInput["kind"]) => {
    try {
      await respond.mutateAsync({ code, kind, note: kind === "tried" ? note.trim() : "" });
    } catch {
      return; // shown by the ErrorAlert below
    }
    if (kind === "put_aside") {
      showUndo(t("findings.tried.putAsideDone", { finding: title }), t("care.undo"), undo);
    } else {
      setNoting(false);
      setNote("");
    }
  };

  return (
    <Stack gap="xs">
      <ErrorAlert error={respond.error} />
      {noting ? (
        <>
          <Textarea
            label={t("findings.tried.note", { finding: title })}
            autosize
            autoFocus
            minRows={2}
            maxLength={2000}
            value={note}
            onChange={(event) => {
              setNote(event.currentTarget.value);
            }}
          />
          <Group gap="xs">
            <Button
              size="xs"
              loading={respond.isPending}
              onClick={() => {
                void send("tried");
              }}
            >
              {t("findings.tried.save")}
            </Button>
            <Button
              size="xs"
              variant="default"
              onClick={() => {
                setNoting(false);
              }}
            >
              {t("findings.tried.cancel")}
            </Button>
          </Group>
        </>
      ) : (
        <Group gap="xs">
          <Button
            size="xs"
            variant="light"
            aria-label={t("findings.tried.triedFor", { finding: title })}
            autoFocus={noted}
            onClick={() => {
              setNoted(true);
              setNoting(true);
            }}
          >
            {t("findings.tried.tried")}
          </Button>
          <Button
            size="xs"
            variant="default"
            loading={respond.isPending}
            aria-label={t("findings.tried.putAsideFor", { finding: title })}
            onClick={() => {
              void send("put_aside");
            }}
          >
            {t("findings.tried.putAside")}
          </Button>
        </Group>
      )}
    </Stack>
  );
}
