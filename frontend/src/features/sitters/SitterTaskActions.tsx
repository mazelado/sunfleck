import { Badge, Box, Button, Group, Stack, Text } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { Feedback } from "../../api/care";
import type { Logged } from "./logged";

interface SitterTaskActionsProps {
  watering: boolean;
  plant: string;
  /** The care ("Water"), and as done ("Watered"). */
  careName: string;
  careDone: string;
  logged: Logged | undefined;
  canUndo: boolean;
  busy: boolean;
  onLog: (skipped: boolean, feedback: Feedback | null) => void;
  onUndo: () => void;
}

const SOIL: Feedback[] = ["too_dry", "just_right", "still_wet"];

/**
 * Done (named for the care, as done: it's told, not asked for) or Skip. Watering asks how the
 * soil was first, and "still wet" skips it. Once logged, it says so, with Undo for a few minutes.
 */
export function SitterTaskActions(props: SitterTaskActionsProps) {
  const { watering, plant, careName, careDone, logged, canUndo, busy, onLog, onUndo } = props;
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  // Which button was pressed, for its spinner.
  const [skipping, setSkipping] = useState(false);
  const labels = { care: careName, plant };

  // Each step replaces the button that was pressed: focus goes to what replaced it.
  const box = useRef<HTMLDivElement>(null);
  const step = logged ? "logged" : asking ? "asking" : "to do";
  const before = useRef(step);
  useEffect(() => {
    if (before.current === step) return;
    before.current = step;
    if (document.activeElement === document.body) box.current?.focus({ preventScroll: true });
  }, [step]);

  const log = (skipped: boolean, feedback: Feedback | null) => {
    setAsking(false);
    setSkipping(skipped);
    onLog(skipped, feedback);
  };
  return (
    <Box
      ref={box}
      tabIndex={-1}
      role="group"
      aria-label={asking ? t("care.howWasSoil") : t("sitter.doneFor", labels)}
    >
      <Group gap="sm">
        <div role="status">
          {logged && (
            <Badge color={logged.skipped ? "gray" : "leaf"} variant="light" size="lg">
              {logged.skipped ? t("sitter.skipped") : t("sitter.done")}
            </Badge>
          )}
        </div>
        {logged && canUndo && (
          <Button
            variant="subtle"
            size="compact-sm"
            onClick={onUndo}
            loading={busy}
            aria-label={t("sitter.undoFor", labels)}
          >
            {t("sitter.undo")}
          </Button>
        )}
      </Group>
      {!logged && asking && (
        <Stack gap="xs">
          <Text size="sm" fw={600}>
            {t("care.howWasSoil")}
          </Text>
          <Group gap="xs">
            {SOIL.map((answer) => (
              <Button
                key={answer}
                variant="light"
                onClick={() => {
                  log(answer === "still_wet", answer);
                }}
              >
                {t(`sitter.soil.${answer}`)}
              </Button>
            ))}
            <Button
              variant="light"
              onClick={() => {
                log(false, null);
              }}
            >
              {t("sitter.notSure")}
            </Button>
            <Button
              variant="subtle"
              onClick={() => {
                setAsking(false);
              }}
            >
              {t("common.cancel")}
            </Button>
          </Group>
        </Stack>
      )}
      {!logged && !asking && (
        <Group gap="xs">
          <Button
            leftSection={<IconCheck size={16} />}
            loading={busy && !skipping}
            disabled={busy && skipping}
            aria-label={t("sitter.doneFor", { care: careDone, plant })}
            onClick={() => {
              if (watering) setAsking(true);
              else log(false, null);
            }}
          >
            {careDone}
          </Button>
          <Button
            variant="default"
            loading={busy && skipping}
            disabled={busy && !skipping}
            aria-label={t("sitter.skipFor", labels)}
            onClick={() => {
              log(true, null);
            }}
          >
            {t("sitter.skip")}
          </Button>
        </Group>
      )}
    </Box>
  );
}
