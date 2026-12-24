import { Button, Group, Select, Stack, Text, TextInput } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { type CalendarEntry, useSown } from "../../api/garden";
import { useSites } from "../../api/places";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { locationOptions } from "../plants/locationOptions";
import { todayIso } from "../../lib/dates";

/** "Sown": the seedlings become a plant, in a location if one is chosen. */
export function SownDialog({ entry, onClose }: { entry: CalendarEntry; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const sites = useSites().data ?? [];
  const sown = useSown();
  const [locationId, setLocationId] = useState<string | null>(null);
  const [sownOn, setSownOn] = useState(todayIso());

  return (
    <Dialog onClose={onClose} title={t("calendar.sownTitle", { name: entry.name })}>
      <Stack gap="sm">
        <ErrorAlert error={sown.error} />
        <Text size="sm">{t("calendar.sownHelp")}</Text>
        <Select
          label={t("plants.location")}
          placeholder={t("plants.noLocation")}
          clearable
          data={locationOptions(sites)}
          value={locationId}
          onChange={setLocationId}
        />
        <TextInput
          type="date"
          label={t("sowing.sownOn")}
          withAsterisk
          aria-required
          max={todayIso()}
          value={sownOn}
          onChange={(event) => {
            setSownOn(event.currentTarget.value);
          }}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            loading={sown.isPending}
            onClick={() => {
              sown.mutate(
                {
                  seedId: entry.seed_id,
                  locationId: locationId ? Number(locationId) : null,
                  sownOn,
                  indoors: entry.action === "sow_indoors",
                },
                {
                  onSuccess: (result) => {
                    void navigate(`/plants/${String(result.plant_id)}`);
                  },
                },
              );
            }}
          >
            {t("calendar.addSeedlings")}
          </Button>
        </Group>
      </Stack>
    </Dialog>
  );
}
