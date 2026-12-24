import {
  Button,
  Center,
  Group,
  Menu,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  VisuallyHidden,
} from "@mantine/core";
import { IconChartLine, IconPlus, IconQrcode, IconSearch } from "@tabler/icons-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useSites } from "../../api/places";
import { usePlants } from "../../api/plants";
import { EmptyState } from "../../components/EmptyState";
import { LoadError } from "../../components/LoadError";
import { useCanEdit } from "../../lib/useCanEdit";
import { useAreas } from "../../lib/useAreas";
import { ActiveFilters } from "./ActiveFilters";
import { PlantCard } from "./PlantCard";
import { PlantsSkeleton } from "./PlantsSkeleton";
import { focusFilterButton } from "./filterButton";
import { listFilters } from "./plantsList";
import { PlantsViewsHeader } from "./PlantsViewsHeader";
import { useListFilters } from "./useListFilters";
import { PlantFilters } from "./PlantFilters";

/** All plants, as a grid of photo cards, with search and (folded away) filters. */
export function PlantsPage() {
  const { t } = useTranslation();
  const areas = useAreas();
  const canEdit = useCanEdit();
  const sites = useSites().data ?? [];
  const { values, changeFilters, search, changeSearch } = useListFilters();
  const { q, locationId, status, needsRoutine } = values;
  const plants = usePlants(listFilters(values));
  const items = plants.data?.pages.flatMap((page) => page.items) ?? [];
  const count = plants.data?.pages[0]?.count ?? 0;
  const filtered = Boolean(q || locationId || status || needsRoutine);
  const grid = useRef<HTMLDivElement>(null);
  // After "Show more" (disabled while it loads, so it loses focus): the first new card.
  const focusFrom = useRef<number | null>(null);
  useEffect(() => {
    if (focusFrom.current === null || items.length <= focusFrom.current) return;
    grid.current?.querySelectorAll("a")[focusFrom.current]?.focus({ preventScroll: true });
    focusFrom.current = null;
  }, [items.length]);

  return (
    <Stack gap="sm">
      <PlantsViewsHeader
        title={t("plants.title")}
        action={
          canEdit && (
            <Button component={Link} to="/plants/new" leftSection={<IconPlus size={16} />}>
              {t("plants.addPlant")}
            </Button>
          )
        }
        menu={
          <>
            <Menu.Item
              component={Link}
              to="/plants/looking-back"
              leftSection={<IconChartLine size={16} />}
            >
              {t("report.title")}
            </Menu.Item>
            {areas.collection && (
              <Menu.Item
                component={Link}
                to="/plants/labels"
                leftSection={<IconQrcode size={16} />}
              >
                {t("labels.printQr")}
              </Menu.Item>
            )}
          </>
        }
      />

      <Stack gap="xs">
        <Group gap="xs" wrap="nowrap">
          <TextInput
            aria-label={t("plants.search")}
            placeholder={t("plants.searchPlaceholder")}
            leftSection={<IconSearch size={16} />}
            type="search"
            value={search}
            style={{ flexGrow: 1 }}
            onChange={(event) => {
              changeSearch(event.currentTarget.value);
            }}
          />
          <PlantFilters sites={sites} values={values} onChange={changeFilters} />
        </Group>
        <ActiveFilters sites={sites} values={values} onChange={changeFilters} />
      </Stack>

      <LoadError query={plants} />
      {/* Always there, so a screen reader hears what a search or a filter finds. */}
      <VisuallyHidden role="status">
        {plants.data && (count === 0 ? t("plants.noMatches") : t("plants.count", { count }))}
      </VisuallyHidden>
      {plants.isPending ? (
        <PlantsSkeleton />
      ) : !plants.data ? null : items.length === 0 ? (
        <EmptyState
          illustration={filtered ? "search" : "plant"}
          action={
            filtered ? (
              <Button
                variant="light"
                onClick={() => {
                  changeSearch("");
                  changeFilters({ q: "", locationId: null, status: null, needsRoutine: false });
                  focusFilterButton();
                }}
              >
                {t("plants.clearAll")}
              </Button>
            ) : (
              canEdit && (
                <Button component={Link} to="/plants/new" variant="light">
                  {t("plants.addPlant")}
                </Button>
              )
            )
          }
        >
          {filtered ? t("plants.noMatches") : t("plants.empty")}
        </EmptyState>
      ) : (
        <>
          <SimpleGrid ref={grid} cols={{ base: 2, sm: 3, md: 4 }} spacing="sm">
            {items.map((plant) => (
              <PlantCard key={plant.id} plant={plant} />
            ))}
          </SimpleGrid>
          <Text size="sm" c="dimmed" ta="center" aria-hidden>
            {t("plants.count", { count })}
          </Text>
          {plants.hasNextPage && (
            <Center>
              <Button
                variant="default"
                loading={plants.isFetchingNextPage}
                onClick={() => {
                  focusFrom.current = items.length;
                  void plants.fetchNextPage();
                }}
              >
                {t("plants.showMore")}
              </Button>
            </Center>
          )}
        </>
      )}
    </Stack>
  );
}
