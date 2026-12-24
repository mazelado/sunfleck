import { Button, Group, Select, Stack, Text, TextInput } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { usePlantedOut } from "../../api/garden";
import { useSites } from "../../api/places";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { locationOptions } from "../plants/locationOptions";
import { todayIso } from "../../lib/dates";
import { useForm } from "../../lib/useForm";

/** "Planted out": the day (today unless changed), and the bed or spot outdoors it moved to. */
export function PlantedOutDialog({
  plantId,
  plantName,
  onClose,
}: {
  plantId: number;
  plantName: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const applyFieldErrors = useApplyFieldErrors();
  const sites = useSites().data ?? [];
  const outdoors = sites.map((site) => ({
    ...site,
    locations: site.locations.filter((location) => location.kind === "outdoor"),
  }));
  const plantedOut = usePlantedOut(plantId);
  const form = useForm<{ planted_out_on: string; location_id: string | null }>({
    initialValues: { planted_out_on: todayIso(), location_id: null },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await plantedOut.mutateAsync({
        on: values.planted_out_on,
        locationId: values.location_id ? Number(values.location_id) : null,
      });
      onClose();
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <Dialog onClose={onClose} title={t("plantingOut.dialogTitle", { name: plantName })}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={plantedOut.error} />
          <TextInput
            type="date"
            label={t("plantingOut.plantedOutOn")}
            withAsterisk
            aria-required
            max={todayIso()}
            {...form.getInputProps("planted_out_on")}
          />
          <Select
            label={t("plantingOut.where")}
            placeholder={t("plantingOut.stays")}
            description={t("plantingOut.whereHelp")}
            clearable
            data={locationOptions(outdoors)}
            {...form.getInputProps("location_id")}
          />
          {outdoors.every((site) => site.locations.length === 0) && (
            <Text size="xs" c="dimmed">
              {t("plantingOut.noOutdoor")}
            </Text>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={plantedOut.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Dialog>
  );
}
