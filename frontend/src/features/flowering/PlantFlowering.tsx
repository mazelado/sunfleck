import { Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { IconFlower } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  type Flowering,
  useDeleteFlowering,
  useFlowerings,
  useStillInFlower,
} from "../../api/flowering";
import type { Plant } from "../../api/plants";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useCanEdit } from "../../lib/useCanEdit";
import { formatDate } from "../plants/dates";
import { FinishFloweringDialog } from "./FinishFloweringDialog";
import { describeFlowering } from "./floweringWords";

/** How many of the latest times in flower to list. */
const SHOWN = 5;

/**
 * When the plant was in flower: while it is, since when, with Finished flowering (or, after 12
 * weeks, "Still in flower?"); then the times before, the latest first. Nothing at all before
 * the first: "In flower" is in the page's menu, so a plant that never flowers gets no empty card.
 */
export function PlantFlowering({ plant }: { plant: Plant }) {
  const { t, i18n } = useTranslation();
  const canEdit = useCanEdit();
  const flowerings = useFlowerings(plant.id);
  const remove = useDeleteFlowering(plant.id);
  const still = useStillInFlower(plant.id);
  const [finishing, setFinishing] = useState<Flowering | null>(null);
  const items = flowerings.data?.items ?? [];
  if (items.length === 0) return null;
  const open = items.find((item) => item.ended_on === null);

  return (
    <Paper withBorder radius="lg" p="lg" component="section" aria-labelledby="flowering">
      <Stack gap="sm">
        <Title order={2} fz="h4" id="flowering">
          {t("flowering.title")}
        </Title>
        <ErrorAlert error={remove.error ?? still.error} />
        {open && canEdit && (
          <Group gap="xs">
            {open.ask_if_still_in_flower ? (
              <>
                <Text size="sm" fw={500}>
                  {t("flowering.stillInFlower")}
                </Text>
                <Button
                  size="xs"
                  variant="light"
                  loading={still.isPending}
                  onClick={() => {
                    still.mutate(open.id);
                  }}
                >
                  {t("flowering.yes")}
                </Button>
                <Button
                  size="xs"
                  variant="default"
                  onClick={() => {
                    setFinishing(open);
                  }}
                >
                  {t("flowering.finishedShort")}
                </Button>
              </>
            ) : (
              <Button
                size="xs"
                variant="light"
                leftSection={<IconFlower size={14} />}
                onClick={() => {
                  setFinishing(open);
                }}
              >
                {t("flowering.finished")}
              </Button>
            )}
          </Group>
        )}
        <Stack gap="xs" component="ul" m={0} p={0} style={{ listStyle: "none" }}>
          {items.slice(0, SHOWN).map((flowering) => (
            <Group component="li" key={flowering.id} justify="space-between" wrap="nowrap" gap="xs">
              <div>
                <Text size="sm" fw={flowering.ended_on === null ? 500 : undefined}>
                  {describeFlowering(t, i18n.language, flowering)}
                </Text>
                {flowering.notes && (
                  <Text size="sm" c="dimmed">
                    {flowering.notes}
                  </Text>
                )}
              </div>
              {canEdit && (
                <ConfirmDeleteButton
                  iconLabel={t("flowering.delete", {
                    date: formatDate(flowering.started_on, i18n.language),
                  })}
                  label={t("common.delete")}
                  title={t("flowering.deleteTitle")}
                  message={describeFlowering(t, i18n.language, flowering)}
                  onConfirm={async () => {
                    await remove.mutateAsync(flowering.id);
                  }}
                />
              )}
            </Group>
          ))}
        </Stack>
      </Stack>
      {finishing && (
        <FinishFloweringDialog
          plantId={plant.id}
          plantName={plant.nickname}
          flowering={finishing}
          onClose={() => {
            setFinishing(null);
          }}
        />
      )}
    </Paper>
  );
}
