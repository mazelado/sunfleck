import {
  Alert,
  Anchor,
  Button,
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type CalendarEntry, type Seed, useCalendar } from "../../api/garden";
import { useSites } from "../../api/places";
import { LoadError } from "../../components/LoadError";
import { useCanEdit } from "../../lib/useCanEdit";
import { CalendarRow } from "./CalendarRow";
import { calendarItems, groupEntries } from "./calendarDates";
import { isExpired } from "./seedPackets";
import { SownDialog } from "./SownDialog";

/** When to sow, plant out and harvest the household's seeds, and when to sow or plant out the
 * crops on its wishlist, at one of its places. Nothing without seeds or such wishes. */
export function SowingCalendar({
  seeds,
  siteId,
  onSite,
}: {
  seeds: Seed[];
  /** The place it's for; null for the first with frost dates. */
  siteId: number | null;
  onSite: (siteId: number) => void;
}) {
  const { t } = useTranslation();
  const places = useSites();
  const sites = places.data ?? [];
  const calendar = useCalendar(siteId, sites.length > 0);
  const canEdit = useCanEdit();
  const [sowing, setSowing] = useState<CalendarEntry | null>(null);
  // Mostly harvests months away: folded, so the seeds themselves aren't pages down.
  const [showLater, setShowLater] = useState(false);

  const data = calendar.data;
  if (places.isError && !places.data) return <LoadError query={places} />;
  if (sites.length === 0 || (seeds.length === 0 && !data?.wishes.length)) {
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
              allowDeselect={false}
              data={sites.map((site) => ({ value: String(site.id), label: site.name }))}
              value={data ? String(data.site_id) : null}
              onChange={(value) => {
                onSite(Number(value));
              }}
            />
          )}
        </Group>
        <LoadError query={calendar} />
        {calendar.isPending && (
          <Loader role="status" aria-label={t("common.loading")} mx="auto" my="xl" />
        )}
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
                  <Text component="h3" size="sm" fw={500} m={0}>
                    {t(`calendar.groups.${group}`)}
                  </Text>
                  {group === "later" && (
                    <Group>
                      <Button
                        size="xs"
                        variant="subtle"
                        aria-expanded={showLater}
                        onClick={() => {
                          setShowLater((shown) => !shown);
                        }}
                      >
                        {showLater
                          ? t("calendar.hideLater")
                          : t("calendar.showLater", { count: groups.later.length })}
                      </Button>
                    </Group>
                  )}
                  {(group === "later" && !showLater ? [] : groups[group]).map((item) => {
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
                        expired={seeds.some((each) => each.id === seed?.seed_id && isExpired(each))}
                        onSown={
                          seed && sowable && !seed.sown_on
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
        {data && data.entries.length + data.wishes.length > 0 && (
          <Text size="xs" c="dimmed">
            {t("calendar.help")}
          </Text>
        )}
      </Stack>
      {sowing && (
        <SownDialog
          seedId={sowing.seed_id}
          name={sowing.name}
          indoors={sowing.action === "sow_indoors"}
          onClose={() => {
            setSowing(null);
          }}
        />
      )}
    </Paper>
  );
}
