import { Button, Center, Stack, Text, Title } from "@mantine/core";
import { useWindowEvent } from "@mantine/hooks";
import { IconCloudOff } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Navigate, Outlet, ScrollRestoration, useLocation } from "react-router";

import { useSetupStatus } from "../../api/accounts";
import { FullPageLoader } from "../../components/FullPageLoader";
import { usePageHeadingFocus } from "../../lib/usePageHeadingFocus";

/**
 * Sends everyone to the setup page until the first account exists, and away from it after.
 * Around every page, it also moves focus to each new page's heading, and opens each new page at
 * its top, while Back and Forward return to where you were on the page.
 */
export function SetupGate() {
  usePageHeadingFocus();
  const { pathname } = useLocation();
  const setup = useSetupStatus();
  if (setup.isPending) {
    return <FullPageLoader />;
  }
  // Not when the answer was saved (the app opened offline): the saved pages are shown instead.
  if (!setup.data) {
    return (
      <Unreachable
        retrying={setup.isFetching}
        onRetry={() => {
          void setup.refetch();
        }}
      />
    );
  }
  const needsSetup = setup.data.needs_setup;
  if (needsSetup && pathname !== "/setup") {
    return <Navigate to="/setup" replace />;
  }
  if (!needsSetup && pathname === "/setup") {
    return <Navigate to="/" replace />;
  }
  return (
    <>
      {/* A page that only changes its own address (a filter) passes preventScrollReset. */}
      <ScrollRestoration />
      <Outlet />
    </>
  );
}

/**
 * When the server can't be reached, e.g. an installed app opened without a connection. It tries
 * again by itself when the phone's network comes back. (TanStack Query doesn't: it starts out
 * assuming a network, so an app opened without one never counts as having gone offline.)
 */
function Unreachable({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  const { t } = useTranslation();
  useWindowEvent("online", onRetry);
  return (
    <Center component="main" mih="100dvh" p="md">
      <Stack align="center" gap="sm" maw={360} ta="center">
        <IconCloudOff size={48} stroke={1.5} color="var(--mantine-color-dimmed)" />
        <Title order={1} fz="h3">
          {t("unreachable.title")}
        </Title>
        <Text c="dimmed">{t("unreachable.body")}</Text>
        <Button loading={retrying} onClick={onRetry}>
          {t("unreachable.retry")}
        </Button>
      </Stack>
    </Center>
  );
}
