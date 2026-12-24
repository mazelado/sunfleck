import { Container, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/errors";
import {
  type SitterPage,
  type SitterTask,
  useSitterLogCare,
  useSitterUndo,
} from "../../api/sitters";
import { useErrorMessage } from "../../api/useErrorMessage";
import { Logo } from "../../components/Logo";
import { formatDate } from "../plants/dates";
import { type LoggedToday, storeCare, storedCare, taskKey } from "./logged";
import { SitterTaskCard } from "./SitterTaskCard";

/** The sitter's care for one day (and the next), to mark done or skip, and take back. */
export function SitterTasks({
  token,
  data,
  loadedAt,
  onLinkProblem,
}: {
  token: string;
  data: SitterPage;
  /** When the server gave `data`. */
  loadedAt: number;
  /** The link stopped working while the page was open. */
  onLinkProblem: () => void;
}) {
  const { t, i18n } = useTranslation();
  const logCare = useSitterLogCare(token);
  const undo = useSitterUndo(token);
  const errorMessage = useErrorMessage();
  const [logged, setLogged] = useState(() => storedCare(token, data.today));
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    storeCare(token, data.today, logged);
  }, [token, data.today, logged]);
  // Undo goes away when its few minutes are up: look at the clock now and then while there's
  // something to undo.
  const [now, setNow] = useState(() => Date.now());
  const undoable = Object.keys(logged).length > 0;
  useEffect(() => {
    if (!undoable) return undefined;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 15_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [undoable]);
  const date = (iso: string) => formatDate(iso, i18n.language);

  // Asks the server, then shows what changed in the same render as the end of the wait, so the
  // card never shows its new buttons still waiting.
  type Update = (all: LoggedToday) => LoggedToday;
  const run = async (task: SitterTask, ask: () => Promise<Update>) => {
    setBusy(taskKey(task));
    try {
      const next = await ask();
      setBusy(null);
      setLogged(next);
    } catch (error) {
      setBusy(null);
      notifications.show({ color: "red", message: errorMessage(error) });
      if (error instanceof ApiError && error.code.startsWith("sitter_link_")) onLinkProblem();
    }
  };

  // The server lists only what's still to do: what was done today stays, after it.
  const listed = new Set(data.tasks.map(taskKey));
  // Unless it lists it since: then it's to do again, e.g. the household took back what was logged.
  const done = Object.fromEntries(
    Object.entries(logged).filter(([key, item]) => !listed.has(key) || loadedAt <= item.loggedAt),
  );
  const shown = [
    ...data.tasks,
    ...Object.values(done)
      .map((item) => item.task)
      .filter((task) => !listed.has(taskKey(task))),
  ];
  const days = (["today", "tomorrow"] as const).map((day) => ({
    day,
    tasks: shown.filter((task) => task.day === day),
  }));

  return (
    <Container component="main" size="reading" py="lg">
      <Stack gap="lg">
        <Stack gap={6}>
          <Logo size={40} />
          <Title order={1}>{t("sitter.hello", { name: data.sitter_name })}</Title>
          <Text>
            {t("sitter.intro", { household: data.household_name, until: date(data.ends_on) })}
          </Text>
        </Stack>
        {days.map(({ day, tasks }) => (
          <Stack key={day} gap="sm">
            <Title order={2} fz="h4">
              {t(`sitter.days.${day}`)}
            </Title>
            {tasks.length === 0 && <Text c="dimmed">{t(`sitter.nothing.${day}`)}</Text>}
            {tasks.map((task) => {
              const key = taskKey(task);
              return (
                <SitterTaskCard
                  key={key}
                  task={task}
                  today={data.today}
                  units={data.unit_system}
                  logged={done[key]}
                  canUndo={Date.parse(done[key]?.undoUntil ?? "") > now}
                  busy={busy === key}
                  onLog={(skipped, feedback) =>
                    void run(task, async () => {
                      const care = await logCare.mutateAsync({
                        schedule_id: task.schedule_id,
                        skipped,
                        feedback,
                      });
                      return (all) => ({
                        ...all,
                        [key]: {
                          eventId: care.event_id,
                          skipped,
                          undoUntil: care.undo_until,
                          loggedAt: Date.now(),
                          task,
                        },
                      });
                    })
                  }
                  onUndo={() =>
                    void run(task, async () => {
                      const item = logged[key];
                      if (item) await undo.mutateAsync(item.eventId);
                      return (all) =>
                        Object.fromEntries(Object.entries(all).filter(([id]) => id !== key));
                    })
                  }
                />
              );
            })}
          </Stack>
        ))}
        <Text size="sm" c="dimmed">
          {t("sitter.footer", { until: date(data.ends_on) })}
        </Text>
      </Stack>
    </Container>
  );
}
