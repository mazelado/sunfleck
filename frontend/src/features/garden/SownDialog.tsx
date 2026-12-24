import { Button, Group, Select, Stack, Text, TextInput } from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { useSown } from "../../api/garden";
import { useSites } from "../../api/places";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { todayIso } from "../../lib/dates";
import { useForm } from "../../lib/useForm";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { locationOptions } from "../plants/locationOptions";

/** "Sown": the seedlings become a plant, in a location if one is chosen. */
export function SownDialog({
  seedId,
  name,
  indoors = null,
  onClose,
}: {
  seedId: number;
  name: string;
  /** Sown indoors or out, from the calendar; null when not known: then the room says. */
  indoors?: boolean | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const applyFieldErrors = useApplyFieldErrors();
  const sites = (useSites().data ?? []).map((site) => ({
    ...site,
    locations: site.locations.filter(
      (location) => indoors === null || (location.kind === "indoor") === indoors,
    ),
  }));
  const sown = useSown();
  const form = useForm<{ sown_on: string; location_id: string | null }>({
    initialValues: { sown_on: todayIso(), location_id: null },
    validate: { sown_on: isNotEmpty(t("validation.required")) },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      const result = await sown.mutateAsync({
        seedId,
        locationId: values.location_id ? Number(values.location_id) : null,
        sownOn: values.sown_on,
        indoors,
      });
      await navigate(`/plants/${String(result.plant_id)}`);
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <Dialog onClose={onClose} title={t("calendar.sownTitle", { name })}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={sown.error} />
          <Text size="sm">{t("calendar.sownHelp")}</Text>
          <Select
            label={t("plants.location")}
            placeholder={t("plants.noLocation")}
            clearable
            data={locationOptions(sites)}
            {...form.getInputProps("location_id")}
          />
          <TextInput
            type="date"
            label={t("sowing.sownOn")}
            withAsterisk
            aria-required
            max={todayIso()}
            {...form.getInputProps("sown_on")}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={sown.isPending}>
              {t("calendar.addSeedlings")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Dialog>
  );
}
