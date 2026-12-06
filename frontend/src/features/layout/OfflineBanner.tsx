import { Group, Text } from "@mantine/core";
import { useWindowEvent } from "@mantine/hooks";
import { IconCloudOff } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useReachable } from "../../api/reachable";

/**
 * "Offline · last updated at 10:42", above the page while Sunfleck can't be reached, so what's
 * shown is known to be what was last loaded. Nothing when all is well.
 */
export function OfflineBanner() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const reachable = useReachable();
  // Ask again when the phone's network is back. (TanStack Query only does when it saw the
  // network go, which it doesn't when the app was opened without one.)
  useWindowEvent("online", () => {
    if (!reachable) void queryClient.refetchQueries({ type: "active" });
  });
  let label = "";
  if (!reachable) {
    const updated = Math.max(
      0,
      ...queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.state.dataUpdatedAt),
    );
    const at = new Date(updated);
    const time = new Intl.DateTimeFormat(i18n.language, { timeStyle: "short" }).format(at);
    const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" }).format(at);
    label =
      updated === 0
        ? t("offline.offline")
        : at.toDateString() === new Date().toDateString()
          ? t("offline.updatedAt", { time })
          : t("offline.updatedOn", { date, time });
  }
  // Always there, so screen readers announce it when it appears.
  return (
    <div aria-live="polite">
      {label && (
        <Group gap="xs" wrap="nowrap" c="dimmed" mb="md">
          <IconCloudOff size={18} stroke={1.5} aria-hidden />
          <Text size="sm">{label}</Text>
        </Group>
      )}
    </div>
  );
}
