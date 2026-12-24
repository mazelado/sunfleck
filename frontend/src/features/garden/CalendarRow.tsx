import { Badge, Button, Group, Stack, Text } from "@mantine/core";
import { IconSeeding } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { CalendarItem } from "./calendarDates";
import { daysBetween } from "./calendarDates";
import { localDate } from "../../lib/dates";

/** One step on the sowing calendar: for seeds the household has (with **Sown** while it's
 * time to sow them), or for a crop on its wishlist. */
export function CalendarRow({
  item,
  today,
  soon,
  expired,
  onSown,
}: {
  item: CalendarItem;
  today: string;
  soon: boolean;
  /** Whether the packet is past its sow-by year. */
  expired: boolean;
  /** Offered for seeds, while it's time to sow them. */
  onSown?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const format = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short" });
  const range = `${format.format(localDate(item.starts_on))} – ${format.format(localDate(item.ends_on))}`;
  return (
    <Group justify="space-between" wrap="nowrap" gap="xs">
      <Stack gap={0} style={{ minWidth: 0 }}>
        <Text size="sm">{t(`calendar.actions.${item.action}`, { name: item.name })}</Text>
        <Text size="xs" c="dimmed">
          {range}
          {soon && ` · ${t("calendar.inDays", { count: daysBetween(today, item.starts_on) })}`}
        </Text>
        {item.seed?.sown_on && (
          <Text size="xs" c="var(--mantine-color-leaf-light-color)" fw={500}>
            {t("calendar.sownOn", { date: format.format(localDate(item.seed.sown_on)) })}
          </Text>
        )}
        {expired && onSown && (
          <Text size="xs" c="var(--mantine-color-orange-light-color)">
            {t("seeds.expired")}
          </Text>
        )}
      </Stack>
      {item.wish ? (
        <Badge variant="light" style={{ flexShrink: 0 }}>
          {t("calendar.onWishlist")}
        </Badge>
      ) : (
        onSown && (
          <Button
            size="xs"
            variant="light"
            leftSection={<IconSeeding size={14} />}
            aria-label={t("calendar.sownLabel", { name: item.name })}
            onClick={onSown}
            style={{ flexShrink: 0 }}
          >
            {t("calendar.sown")}
          </Button>
        )
      )}
    </Group>
  );
}
