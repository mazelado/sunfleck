import { Button, Loader, Stack, Text, Title } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type Seed, useSeeds } from "../../api/garden";
import { EmptyState } from "../../components/EmptyState";
import { LoadError } from "../../components/LoadError";
import { useCanEdit } from "../../lib/useCanEdit";
import { PlantsViewsHeader } from "../plants/PlantsViewsHeader";
import { SeedCard } from "./SeedCard";
import { SeedForm } from "./SeedForm";
import { seedName } from "./seedPackets";
import { SowingCalendar } from "./SowingCalendar";
import { SownDialog } from "./SownDialog";
import { StartNowCard } from "./StartNowCard";

/** The seeds the household has, for the sowing calendar. */
export function SeedsPage() {
  const { t } = useTranslation();
  const seeds = useSeeds();
  const canEdit = useCanEdit();
  // The seeds being edited: a packet, "new", or none.
  const [editing, setEditing] = useState<Seed | "new" | null>(null);

  const [sowing, setSowing] = useState<Seed | null>(null);
  // The place the calendar, and what can be started now, are for.
  const [siteId, setSiteId] = useState<number | null>(null);

  const items = seeds.data ?? [];
  return (
    <Stack gap="lg">
      <PlantsViewsHeader
        title={t("seeds.title")}
        action={
          canEdit && (
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={() => {
                setEditing("new");
              }}
            >
              {t("seeds.add")}
            </Button>
          )
        }
      />
      <Text c="dimmed" size="sm">
        {t("seeds.intro")}
      </Text>
      <LoadError query={seeds} />
      {/* Below the header, so the views don't jump while loading. */}
      {seeds.isPending && <Loader role="status" aria-label={t("common.loading")} mx="auto" />}
      {!seeds.isPending && <SowingCalendar seeds={items} siteId={siteId} onSite={setSiteId} />}
      {!seeds.isPending && <StartNowCard siteId={siteId} />}
      {items.length === 0 && !seeds.isPending && !seeds.error && (
        <EmptyState illustration="seeds">{t("seeds.empty")}</EmptyState>
      )}
      {items.length > 0 && (
        <Title order={2} fz="h4">
          {t("seeds.yours")}
        </Title>
      )}
      {items.map((seed) => (
        <SeedCard
          key={seed.id}
          seed={seed}
          canEdit={canEdit}
          onSown={() => {
            setSowing(seed);
          }}
          onEdit={() => {
            setEditing(seed);
          }}
        />
      ))}
      {sowing && (
        <SownDialog
          seedId={sowing.id}
          name={seedName(sowing)}
          onClose={() => {
            setSowing(null);
          }}
        />
      )}
      {editing !== null && (
        <SeedForm
          seed={editing === "new" ? undefined : editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </Stack>
  );
}
