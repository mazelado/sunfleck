import { Anchor, Button, Container, Group, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useCareInQueue } from "../../api/careQueue";
import { useSites } from "../../api/places";
import { usePlants } from "../../api/plants";
import { useToday } from "../../api/today";
import { EmptyState } from "../../components/EmptyState";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useCanEdit } from "../../lib/useCanEdit";
import { useAreas } from "../../lib/useAreas";
import { GardenNote } from "../garden/GardenNote";
import { HardeningOffCard } from "../garden/HardeningOffCard";
import { GettingStarted } from "../home/GettingStarted";
import { ComingUp } from "./ComingUp";
import { groupBy } from "./grouping";
import { PlantNotes } from "./PlantNotes";
import { queuedFor } from "./queuedFor";
import { TaskGroup } from "./TaskGroup";
import { TodayHeader } from "./TodayHeader";
import { TodaySkeleton } from "./TodaySkeleton";
import { WeatherCard } from "./WeatherCard";
import { WeatherWarningNotes } from "./WeatherWarningNotes";

/** The household's care for today: what's overdue or due, by location, then what's coming up. */
export function TodayPage() {
  const { t } = useTranslation();
  const areas = useAreas();
  const today = useToday();
  const canEdit = useCanEdit();
  const queue = useCareInQueue();
  const places = useSites().data;
  const plantCount = usePlants().data?.pages[0]?.count;

  if (today.isPending) {
    return <TodaySkeleton />;
  }
  if (!today.data) {
    return (
      <Container size="reading" px={0}>
        <Stack gap="lg">
          <TodayHeader />
          <ErrorAlert error={today.error} />
          <Group>
            <Button loading={today.isFetching} onClick={() => void today.refetch()}>
              {t("unreachable.retry")}
            </Button>
          </Group>
        </Stack>
      </Container>
    );
  }
  const { sites, tasks, warnings, unscheduled_plants: unscheduled } = today.data;
  const due = tasks.filter((task) => task.days_until <= 0);
  // Without what was just done and isn't sent yet.
  const toDo = due.filter((task) => !queuedFor(queue, task));
  const upcoming = tasks.filter((task) => task.days_until > 0);
  // The room alone when there's only one place to be in; else which place it's in too.
  const onePlace = (places?.length ?? 0) <= 1;
  const byLocation = groupBy(due, (task) =>
    task.plant.location
      ? onePlace
        ? task.plant.location.name
        : `${task.plant.location.site_name} · ${task.plant.location.name}`
      : t("today.noLocation"),
  );
  const weatherWarning =
    warnings.some((warning) => warning.kind === "cold" || warning.kind === "hot") ||
    sites.some((site) => site.alerts.some((alert) => alert.kind === "frost"));
  // A new household, with no plants and so no care: the first steps instead of empty lists.
  const isNew = plantCount === 0 && places !== undefined && tasks.length === 0 && unscheduled === 0;

  return (
    // A reading width on wide screens, so each plant's name and its buttons sit together.
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <TodayHeader toDo={toDo.length} />

        {isNew && <GettingStarted sites={places} canEdit={canEdit} />}

        {sites.length > 0 && <WeatherCard sites={sites} warnings={warnings} />}

        <WeatherWarningNotes warnings={warnings} sites={sites} />
        {due.length === 0 && <PlantNotes today={today.data} />}

        {areas.garden && <GardenNote />}
        {areas.garden && <HardeningOffCard />}

        {!isNew && (
          <>
            <Stack gap="sm">
              <Title order={2} fz="h4">
                {t("today.needsCare")}
              </Title>
              {due.length === 0 && (
                <EmptyState illustration="done">
                  {weatherWarning ? t("today.caughtUpWeather") : t("today.allCaughtUp")}
                </EmptyState>
              )}
              {!canEdit && due.length > 0 && (
                <Text size="sm" c="dimmed">
                  {t("today.viewerHelp")}
                </Text>
              )}
              {[...byLocation].map(([location, group]) => (
                <TaskGroup
                  key={location}
                  title={location}
                  place={group[0]?.plant.location?.name}
                  tasks={group}
                  canEdit={canEdit}
                />
              ))}
            </Stack>

            {/* Today's care comes first; these can wait. */}
            {due.length > 0 && <PlantNotes today={today.data} />}

            <ComingUp tasks={upcoming} canEdit={canEdit} />

            <Anchor component={Link} to="/away" size="sm">
              {t("away.link")}
            </Anchor>
          </>
        )}
      </Stack>
    </Container>
  );
}
