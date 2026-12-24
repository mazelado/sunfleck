import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useSites } from "../../api/places";
import { PageHeader } from "../../components/PageHeader";
import { DueCount } from "./DueCount";

/** The top of Today: the date, the title and how much care is still to do, if it's known. */
export function TodayHeader({ toDo = 0 }: { toDo?: number }) {
  const { t, i18n } = useTranslation();
  const zones = new Set(useSites().data?.map((site) => site.timezone));
  const [zone] = zones;
  return (
    <PageHeader
      title={t("today.title")}
      eyebrow={
        <Text className="sunfleck-card-label" size="xs">
          {/* The day it is at home, as for the care below; this device's with homes in several
              time zones. */}
          {longDate(i18n.language, zones.size === 1 ? zone : undefined)}
        </Text>
      }
      action={toDo > 0 && <DueCount count={toDo} />}
    />
  );
}

function longDate(locale: string, timeZone?: string): string {
  const format = { weekday: "long", month: "long", day: "numeric" } as const;
  try {
    return new Intl.DateTimeFormat(locale, { ...format, timeZone }).format(new Date());
  } catch {
    // A time zone this browser doesn't know (yet).
    return new Intl.DateTimeFormat(locale, format).format(new Date());
  }
}
