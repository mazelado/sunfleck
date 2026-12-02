import { Anchor, Button, Collapse, Group, List, Stack, Text } from "@mantine/core";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { useCareTypes } from "../../api/care";
import type { Plant } from "../../api/plants";
import { useUnits } from "../../lib/useUnits";
import { CareEventDialog } from "../care/CareEventDialog";
import { formatDateTime } from "./dates";

/**
 * Repotting, next to the pot: when the plant was last repotted, and when to repot, from the
 * Tulip content review (docs/), with a way to log it. Not for plants in the ground.
 */
export function PlantRepotting({ plant, canEdit }: { plant: Plant; canEdit: boolean }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const [open, setOpen] = useState(false);
  const [logging, setLogging] = useState(false);
  const signsId = useId();
  const repot = useCareTypes().data?.find((type) => type.is_builtin && type.key === "repot");
  if (plant.container_material === "in_ground") return null;
  return (
    <Stack gap={4}>
      <Group gap="xs" wrap="nowrap" align="baseline">
        <Text size="sm" c="dimmed" w={110} style={{ flexShrink: 0 }}>
          {t("plants.repotting.last")}
        </Text>
        <Text size="sm">
          {plant.last_repotted_at
            ? formatDateTime(plant.last_repotted_at, i18n.language)
            : t("plants.repotting.notYet")}
        </Text>
      </Group>
      <Anchor
        component="button"
        type="button"
        size="sm"
        aria-expanded={open}
        aria-controls={signsId}
        onClick={() => {
          setOpen((was) => !was);
        }}
        style={{ alignSelf: "flex-start" }}
      >
        {t("plants.repotting.when")}
      </Anchor>
      <Collapse expanded={open} id={signsId}>
        <Stack gap="xs" pt={4}>
          <Text size="sm" fw={500}>
            {t("plants.repotting.signs")}
          </Text>
          <List size="sm" spacing={2}>
            <List.Item>{t("plants.repotting.roots")}</List.Item>
            <List.Item>{t("plants.repotting.circling")}</List.Item>
            <List.Item>{t("plants.repotting.driesFast")}</List.Item>
            <List.Item>{t("plants.repotting.smallLeaves")}</List.Item>
          </List>
          <Text size="sm">{t("plants.repotting.noSigns")}</Text>
          <Text size="sm">
            {t("plants.repotting.biggerPot", {
              size: units === "imperial" ? "1–2 in" : "2.5–5 cm",
            })}
          </Text>
          {canEdit && repot && (
            <Button
              variant="light"
              size="compact-sm"
              onClick={() => {
                setLogging(true);
              }}
              style={{ alignSelf: "flex-start" }}
            >
              {t("plants.repotting.log")}
            </Button>
          )}
        </Stack>
      </Collapse>
      {logging && repot && (
        <CareEventDialog
          plantId={plant.id}
          careTypeId={repot.id}
          onClose={() => {
            setLogging(false);
          }}
        />
      )}
    </Stack>
  );
}
