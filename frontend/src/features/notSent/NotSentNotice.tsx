import { Anchor, Group, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";

import { useKeptCare } from "../../api/keptCare";

/** Above the page while some care Sunfleck refused is kept: how many, and a way to see why. */
export function NotSentNotice() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const count = useKeptCare().filter((kept) => kept.notSent).length;
  if (count === 0 || pathname === NOT_SENT_PATH) return null;
  return (
    <Group gap="xs" wrap="nowrap" c="var(--mantine-color-red-light-color)" mb="md">
      <IconAlertTriangle size={18} stroke={1.5} aria-hidden />
      <Text size="sm">
        {t("notSent.notice", { count })} ·{" "}
        <Anchor component={Link} to={NOT_SENT_PATH} size="sm">
          {t("notSent.see")}
        </Anchor>
      </Text>
    </Group>
  );
}

const NOT_SENT_PATH = "/care/not-sent";
