import { Group, Loader, Text } from "@mantine/core";
import { IconCloudOff } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useCareInQueue } from "../../api/careQueue";
import { api } from "../../api/client";
import { useReachable } from "../../api/reachable";

/** While Sunfleck can't be reached, how often to ask whether it can be again. */
const CHECK_EVERY_MS = 60_000;

/**
 * Above the page while Sunfleck can't be reached: "Offline · last updated at 10:42", so what's
 * shown is known to be what was last loaded, or "Offline · 2 cares waiting to send"; when it can
 * be again, "Sending 2 cares…" until they're sent. Nothing when all is well.
 */
export function OfflineBanner() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const reachable = useReachable();
  const queue = useCareInQueue();
  const waiting = queue.reduce((count, care) => count + care.plantIds.length, 0);
  // Care being sent after Sunfleck couldn't be reached (not care sent as it's logged).
  const [catchingUp, setCatchingUp] = useState(waiting > 0);
  if (!reachable && waiting > 0 && !catchingUp) setCatchingUp(true);
  if (waiting === 0 && catchingUp) setCatchingUp(false);

  // Ask whether Sunfleck can be reached again, so kept care is sent when it can: the phone says
  // when its own network is back, but not when the server is (e.g. behind a VPN).
  useEffect(() => {
    if (reachable) return;
    const timer = setInterval(() => {
      void api.GET("/api/v1/health").catch(() => undefined);
    }, CHECK_EVERY_MS);
    return () => {
      clearInterval(timer);
    };
  }, [reachable]);

  let label = "";
  if (reachable) {
    if (catchingUp) label = t("offline.sending", { count: waiting });
  } else if (waiting > 0) {
    label = t("offline.waiting", { count: waiting });
  } else {
    const updated = lastUpdated(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.state.dataUpdatedAt),
      i18n.language,
    );
    if (!updated) label = t("offline.offline");
    else if (updated.date)
      label = t("offline.updatedOn", { date: updated.date, time: updated.time });
    else label = t("offline.updatedAt", { time: updated.time });
  }
  // Always there, so screen readers announce it when it appears.
  return (
    <div aria-live="polite">
      {label && (
        <Group gap="xs" wrap="nowrap" c="dimmed" mb="md">
          {reachable ? <Loader size="xs" /> : <IconCloudOff size={18} stroke={1.5} aria-hidden />}
          <Text size="sm">{label}</Text>
        </Group>
      )}
    </div>
  );
}

/** When the newest of what's shown was loaded, from when each list was: its time, and its day
 * unless that's today; or null when nothing was. */
function lastUpdated(times: number[], language: string) {
  const updated = Math.max(0, ...times);
  if (updated === 0) return null;
  const at = new Date(updated);
  const time = new Intl.DateTimeFormat(language, { timeStyle: "short" }).format(at);
  const today = at.toDateString() === new Date().toDateString();
  const date = today ? null : new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(at);
  return { time, date };
}
