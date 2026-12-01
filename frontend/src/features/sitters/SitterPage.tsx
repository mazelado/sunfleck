import { Container, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";

import { useSitterLogCare, useSitterPage, useSitterUndo } from "../../api/sitters";
import { useErrorMessage } from "../../api/useErrorMessage";
import { FullPageLoader } from "../../components/FullPageLoader";
import { Logo } from "../../components/Logo";
import { formatDate } from "../plants/dates";
import { SitterLinkProblem } from "./SitterLinkProblem";
import type { Logged } from "./logged";
import { SitterTaskCard } from "./SitterTaskCard";
import { useNoReferrer } from "./useNoReferrer";

/**
 * A plant sitter's page, from their link, with no account: the care due today and tomorrow,
 * plant by plant, to mark done or skip. In the sitter's browser's language.
 */
export function SitterPage() {
  const { t, i18n } = useTranslation();
  const token = useParams().token ?? "";
  useNoReferrer();
  const page = useSitterPage(token);
  const logCare = useSitterLogCare(token);
  const undo = useSitterUndo(token);
  const errorMessage = useErrorMessage();
  const [logged, setLogged] = useState<Record<number, Logged>>({});
  const [busy, setBusy] = useState<number | null>(null);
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

  if (page.isPending) {
    return <FullPageLoader />;
  }
  if (page.isError) {
    return <SitterLinkProblem error={page.error} />;
  }
  const data = page.data;
  const date = (iso: string) => formatDate(iso, i18n.language);

  // Asks the server, then shows what changed in the same render as the end of the wait, so the
  // card never shows its new buttons still waiting.
  type Update = (all: Record<number, Logged>) => Record<number, Logged>;
  const run = async (scheduleId: number, ask: () => Promise<Update>) => {
    setBusy(scheduleId);
    try {
      const next = await ask();
      setBusy(null);
      setLogged(next);
    } catch (error) {
      setBusy(null);
      notifications.show({ color: "red", message: errorMessage(error) });
    }
  };

  const days = (["today", "tomorrow"] as const).map((day) => ({
    day,
    tasks: data.tasks.filter((task) => task.day === day),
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
            {tasks.map((task) => (
              <SitterTaskCard
                key={task.schedule_id}
                task={task}
                today={data.today}
                units={data.unit_system}
                logged={logged[task.schedule_id]}
                canUndo={Date.parse(logged[task.schedule_id]?.undoUntil ?? "") > now}
                busy={busy === task.schedule_id}
                onLog={(skipped, feedback) =>
                  void run(task.schedule_id, async () => {
                    const done = await logCare.mutateAsync({
                      schedule_id: task.schedule_id,
                      skipped,
                      feedback,
                    });
                    return (all: Record<number, Logged>) => ({
                      ...all,
                      [task.schedule_id]: {
                        eventId: done.event_id,
                        skipped,
                        undoUntil: done.undo_until,
                      },
                    });
                  })
                }
                onUndo={() =>
                  void run(task.schedule_id, async () => {
                    const item = logged[task.schedule_id];
                    if (item) await undo.mutateAsync(item.eventId);
                    return (all: Record<number, Logged>) =>
                      Object.fromEntries(
                        Object.entries(all).filter(([id]) => Number(id) !== task.schedule_id),
                      );
                  })
                }
              />
            ))}
          </Stack>
        ))}
        <Text size="sm" c="dimmed">
          {t("sitter.footer", { until: date(data.ends_on) })}
        </Text>
      </Stack>
    </Container>
  );
}
