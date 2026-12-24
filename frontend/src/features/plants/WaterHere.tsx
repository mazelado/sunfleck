import { Button, Group } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import { useCareTypes } from "../../api/care";
import { useLogCareForPlants } from "../../api/careQueue";
import type { Location } from "../../api/places";
import type { PlantSummary } from "../../api/plants";
import { useErrorMessage } from "../../api/useErrorMessage";
import { CareIcon } from "../care/icons";
import { useCareTypeName } from "../care/useCareTypeName";
import { useUndoable } from "../care/useUndoable";
import { LOOKED_AFTER } from "./lookedAfter";

/** Water plants here at once: first those that are due, when only some are, and every plant
 * looked after here (e.g. after watering the whole room). */
export function WaterHere({ location, plants }: { location: Location; plants: PlantSummary[] }) {
  const { t } = useTranslation();
  const { name } = useCareTypeName();
  const errorMessage = useErrorMessage();
  const water = useCareTypes().data?.find((type) => type.key === "water");
  const logForPlants = useLogCareForPlants();
  const undoable = useUndoable();
  const all = plants.filter((plant) => LOOKED_AFTER.has(plant.status));
  const due = all.filter((plant) => (plant.glance.water?.due_in_days ?? 1) <= 0);
  if (!water || all.length < 2) {
    return null;
  }
  const someDue = due.length > 0 && due.length < all.length;

  async function handleWater(watered: PlantSummary[]) {
    if (!water) return;
    try {
      const events = await logForPlants.log(
        {
          plant_ids: watered.map((plant) => plant.id),
          care_type_id: water.id,
          notes: "",
          skipped: false,
        },
        watered.map((plant) => plant.nickname),
      );
      undoable(
        t("places.wateredAllHere", { count: watered.length, location: location.name }),
        events,
      );
    } catch (error) {
      notifications.show({ color: "red", message: errorMessage(error) });
    }
  }

  const loading = logForPlants.isPending && !logForPlants.isPaused;
  const icon = <CareIcon icon={water.icon} size={14} />;
  return (
    <Group gap="xs">
      {someDue && (
        <Button
          size="xs"
          variant="light"
          leftSection={icon}
          loading={loading}
          aria-label={t("places.waterDueIn", { count: due.length, location: location.name })}
          onClick={() => void handleWater(due)}
        >
          {t("places.waterDueHere", { count: due.length })}
        </Button>
      )}
      <Button
        size="xs"
        variant={someDue ? "subtle" : "light"}
        leftSection={icon}
        loading={loading}
        aria-label={t("today.allIn", {
          care: name(water),
          count: all.length,
          location: location.name,
        })}
        onClick={() => void handleWater(all)}
      >
        {t("places.waterAllHere", { count: all.length })}
      </Button>
    </Group>
  );
}
