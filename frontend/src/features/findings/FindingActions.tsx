import { Button, Group, Stack, Textarea } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type FindingResponseInput, useRespondToFinding } from "../../api/findings";
import { ErrorAlert } from "../../components/ErrorAlert";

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
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState("");
  const send = (kind: FindingResponseInput["kind"]) => {
    respond.mutate(
      { code, kind, note: kind === "tried" ? note.trim() : "" },
      {
        onSuccess: () => {
          setNoting(false);
          setNote("");
        },
      },
    );
  };

  return (
    <Stack gap="xs">
      <ErrorAlert error={respond.error} />
      {noting ? (
        <>
          <Textarea
            label={t("findings.tried.note", { finding: title })}
            autosize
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
                send("tried");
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
            onClick={() => {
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
              send("put_aside");
            }}
          >
            {t("findings.tried.putAside")}
          </Button>
        </Group>
      )}
    </Stack>
  );
}
