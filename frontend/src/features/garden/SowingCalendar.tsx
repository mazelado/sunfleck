import { Alert, Anchor, Group, Paper, Select, Stack, Text, Title } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type CalendarEntry, useCalendar } from "../../api/garden";
import { useSites } from "../../api/places";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useCanEdit } from "../../lib/useCanEdit";
import { CalendarRow } from "./CalendarRow";
import { calendarItems, groupEntries } from "./calendarDates";
import { SownDialog } from "./SownDialog";

/** When to sow, plant out and harvest the household's seeds, and when to sow or plant out the
 * crops on its wishlist, at one of its places. Nothing without seeds or such wishes. */
export function SowingCalendar({ hasSeeds }: { hasSeeds: boolean }) {
  const { t } = useTranslation();
  const sites = useSites().data ?? [];
  const [siteId, setSiteId] = useState<number | null>(null);
  const calendar = useCalendar(siteId, sites.length > 0);
  const canEdit = useCanEdit();
  const [sowing, setSowing] = useState<CalendarEntry | null>(null);

  const data = calendar.data;
  if (sites.length === 0 || (!hasSeeds && !data?.wishes.length)) {
    return null;
  }
  const groups = data ? groupEntries(calendarItems(data.entries, data.wishes), data.today) : null;

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={2} fz="h4">
            {t("calendar.title")}
          </Title>
          {sites.length > 1 && (
            <Select
              aria-label={t("calendar.site")}
              size="xs"
              allowDeselect={false}
              data={sites.map((site) => ({ value: String(site.id), label: site.name }))}
              value={data ? String(data.site_id) : null}
              onChange={(value) => {
                setSiteId(value ? Number(value) : null);
              }}
            />
          )}
        </Group>
        <ErrorAlert error={calendar.error} />
        {data?.frost === "unknown" && (
          <Alert variant="light" icon={<IconInfoCircle />}>
            {t("calendar.frostUnknown", { site: data.site_name })}{" "}
            <Anchor component={Link} to={`/places/${String(data.site_id)}`} inherit>
              {t("calendar.enterFrostDates")}
            </Anchor>
          </Alert>
        )}
        {data?.frost === "none" && (
          <Text size="sm" c="dimmed">
            {t("calendar.noFrost", { site: data.site_name })}
          </Text>
        )}
        {data?.frost === "known" && data.entries.length === 0 && data.wishes.length === 0 && (
          <Text size="sm" c="dimmed">
            {t("calendar.empty")}
          </Text>
        )}
        {groups &&
          (["now", "soon", "later"] as const).map(
            (group) =>
              groups[group].length > 0 && (
                <Stack key={group} gap={6}>
                  <Text size="sm" fw={500}>
                    {t(`calendar.groups.${group}`)}
                  </Text>
                  {groups[group].map((item) => {
                    const seed = item.seed;
                    const sowable =
                      canEdit &&
                      group !== "later" &&
                      (item.action === "sow_indoors" || item.action === "sow_outdoors");
                    return (
                      <CalendarRow
                        key={item.key}
                        item={item}
                        today={data?.today ?? item.starts_on}
                        soon={group === "soon"}
                        onSown={
                          seed && sowable
                            ? () => {
                                setSowing(seed);
                              }
                            : undefined
                        }
                      />
                    );
                  })}
                </Stack>
              ),
          )}
        <Text size="xs" c="dimmed">
          {t("calendar.help")}
        </Text>
      </Stack>
      {sowing && (
        <SownDialog
          entry={sowing}
          onClose={() => {
            setSowing(null);
          }}
        />
      )}
    </Paper>
  );
}
