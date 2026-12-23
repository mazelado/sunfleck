import { Anchor, Badge, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useStartNow } from "../../api/garden";
import { useSites } from "../../api/places";
import { ErrorAlert } from "../../components/ErrorAlert";
import { localDate } from "../../lib/dates";

/** "What can I start now?": the crops whose sowing window is open this month at the place,
 * whether or not the household has their seeds. */
export function StartNowCard() {
  const { t, i18n } = useTranslation();
  const sites = useSites().data ?? [];
  const startNow = useStartNow(sites.length > 0);
  const data = startNow.data;

  if (sites.length === 0 || (data && data.frost !== "known")) {
    return null;
  }
  const format = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short" });
  const range = (from: string, to: string) =>
    `${format.format(localDate(from))} – ${format.format(localDate(to))}`;
  const upperFirst = (name: string) =>
    name.charAt(0).toLocaleUpperCase(i18n.language) + name.slice(1);

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("startNow.title")}
        </Title>
        <ErrorAlert error={startNow.error} />
        {data && (
          <Text size="sm" c="dimmed">
            {data.items.length > 0
              ? t("startNow.intro", { site: data.site_name })
              : t("startNow.none", { site: data.site_name })}
          </Text>
        )}
        {data?.items.map((item) => (
          <Group
            key={`${String(item.taxon_id)}-${item.action}`}
            justify="space-between"
            wrap="nowrap"
            gap="xs"
          >
            <Stack gap={0} style={{ minWidth: 0 }}>
              <Anchor component={Link} to={`/guide/species/${String(item.taxon_id)}`} size="sm">
                {upperFirst(item.common_name ?? item.scientific_name)}
              </Anchor>
              <Text size="xs" c="dimmed">
                {t(`crop.actions.${item.action}`)} · {range(item.starts_on, item.ends_on)}
              </Text>
            </Stack>
            {item.seeds > 0 ? (
              <Badge variant="light" color="green" style={{ flexShrink: 0 }}>
                {t("startNow.packets", { count: item.seeds })}
              </Badge>
            ) : (
              item.on_wishlist && (
                <Badge variant="light" style={{ flexShrink: 0 }}>
                  {t("calendar.onWishlist")}
                </Badge>
              )
            )}
          </Group>
        ))}
      </Stack>
    </Paper>
  );
}
