import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { IconSeeding } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useDeleteSowing, usePlantSowing } from "../../api/garden";
import type { Plant } from "../../api/plants";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { LoadError } from "../../components/LoadError";
import { useCanEdit } from "../../lib/useCanEdit";
import { formatDate } from "../plants/dates";
import { ComingUp } from "./ComingUp";
import { HardeningStep } from "./HardeningStep";
import { PlantedOutLine } from "./PlantedOutLine";
import { SeedlingLight } from "./SeedlingLight";
import { SowingDialog } from "./SowingDialog";

/** When and where a plant grown from seed was sown; for a crop that isn't known to be, an
 * offer to say so. */
export function PlantSowing({ plant }: { plant: Plant }) {
  const { t, i18n } = useTranslation();
  const canEdit = useCanEdit();
  const query = usePlantSowing(plant.id);
  const remove = useDeleteSowing(plant.id);
  const [editing, setEditing] = useState(false);
  const data = query.data;

  // Only for a plant known to be grown from seed: for any other, there'd be nothing to miss.
  if (query.isError && !data && plant.lineage.propagation_method === "seed") {
    return <LoadError query={query} />;
  }
  if (!data || (!data.sowing && !(data.from_seed && canEdit))) {
    return null;
  }
  const sowing = data.sowing;
  const dialog = editing && (
    <SowingDialog
      plantId={plant.id}
      plantName={plant.nickname}
      sowing={sowing}
      onClose={() => {
        setEditing(false);
      }}
    />
  );
  const edit = (label: string) => (
    <Button
      size="xs"
      variant="light"
      leftSection={<IconSeeding size={14} />}
      onClick={() => {
        setEditing(true);
      }}
    >
      {label}
    </Button>
  );

  if (!sowing) {
    return (
      <Paper withBorder radius="lg" p="lg">
        <Group justify="space-between">
          <Text size="sm">{t("sowing.offer")}</Text>
          {edit(t("sowing.add"))}
        </Group>
        {dialog}
      </Paper>
    );
  }
  const date = formatDate(sowing.sown_on, i18n.language);
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={2} fz="h4">
            {t("sowing.title")}
          </Title>
          {canEdit && (
            <Group gap="xs">
              {edit(t("sowing.change"))}
              <ConfirmDeleteButton
                iconLabel={t("sowing.remove")}
                label={t("sowing.removeConfirm")}
                title={t("sowing.removeTitle")}
                message={t("sowing.removeMessage", { name: plant.nickname })}
                onConfirm={async () => {
                  await remove.mutateAsync();
                }}
              />
            </Group>
          )}
        </Group>
        <Text size="sm">
          {sowing.indoors ? t("sowing.sownIndoors", { date }) : t("sowing.sownOutdoors", { date })}
        </Text>
        <ComingUp
          plantId={plant.id}
          plantName={plant.nickname}
          sowing={sowing}
          comingUp={data.coming_up}
          canEdit={canEdit}
        />
        {/* What to do today before how bright its spot is. */}
        {data.hardening_off && <HardeningStep item={data.hardening_off} canEdit={canEdit} />}
        {sowing.planted_out_on && (
          <PlantedOutLine plantId={plant.id} on={sowing.planted_out_on} canEdit={canEdit} />
        )}
        {data.seedling_light && (
          <SeedlingLight
            plantId={plant.id}
            siteId={plant.location?.site_id ?? null}
            light={data.seedling_light}
          />
        )}
      </Stack>
      {dialog}
    </Paper>
  );
}
