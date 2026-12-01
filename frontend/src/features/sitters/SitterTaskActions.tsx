import { Badge, Button, Group, Stack, Text } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Feedback } from "../../api/care";
import type { Logged } from "./logged";

interface SitterTaskActionsProps {
  watering: boolean;
  careName: string;
  logged: Logged | undefined;
  canUndo: boolean;
  busy: boolean;
  onLog: (skipped: boolean, feedback: Feedback | null) => void;
  onUndo: () => void;
}

const SOIL: Feedback[] = ["too_dry", "just_right", "still_wet"];

/**
 * Done (named for the care) or Skip. Watering asks how the soil was first, and "still wet"
 * skips it. Once logged, it says so, with Undo for a few minutes.
 */
export function SitterTaskActions(props: SitterTaskActionsProps) {
  const { watering, careName, logged, canUndo, busy, onLog, onUndo } = props;
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  return (
    <>
      {logged ? (
        <Group gap="sm">
          <Badge color={logged.skipped ? "gray" : "leaf"} variant="light" size="lg">
            {logged.skipped ? t("sitter.skipped") : t("sitter.done")}
          </Badge>
          {canUndo && (
            // Its own key: otherwise React reuses the Skip button that was just loading, and
            // its spinner fades out here.
            <Button key="undo" variant="subtle" size="compact-sm" onClick={onUndo} loading={busy}>
              {t("sitter.undo")}
            </Button>
          )}
        </Group>
      ) : asking ? (
        <Stack gap="xs">
          <Text size="sm" fw={600}>
            {t("care.howWasSoil")}
          </Text>
          <Group gap="xs">
            {SOIL.map((answer) => (
              <Button
                key={answer}
                variant="light"
                loading={busy}
                onClick={() => {
                  setAsking(false);
                  onLog(answer === "still_wet", answer);
                }}
              >
                {t(`sitter.soil.${answer}`)}
              </Button>
            ))}
            <Button
              variant="subtle"
              loading={busy}
              onClick={() => {
                setAsking(false);
                onLog(false, null);
              }}
            >
              {t("sitter.notSure")}
            </Button>
          </Group>
        </Stack>
      ) : (
        <Group gap="xs">
          <Button
            leftSection={<IconCheck size={16} />}
            loading={busy}
            onClick={() => {
              if (watering) {
                setAsking(true);
              } else {
                onLog(false, null);
              }
            }}
          >
            {careName}
          </Button>
          <Button
            variant="default"
            loading={busy}
            onClick={() => {
              onLog(true, null);
            }}
          >
            {t("sitter.skip")}
          </Button>
        </Group>
      )}
    </>
  );
}
