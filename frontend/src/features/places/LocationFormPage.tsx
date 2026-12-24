import { Container, Paper, SegmentedControl, Stack, Text, TextInput } from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate, useParams } from "react-router";

import {
  type Location,
  type Site,
  useCreateLocation,
  useDeleteLocation,
  useLocation,
  useUpdateLocation,
} from "../../api/places";
import { FormActions } from "../../components/FormActions";
import { PageHeader } from "../../components/PageHeader";
import { useSiteHome } from "./useSiteHome";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { LeaveDialog } from "../../components/LeaveDialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { FullPageLoader } from "../../components/FullPageLoader";
import { celsiusToDisplay, cmToDisplay, displayToCelsius, displayToCm } from "../../lib/units";
import { useCanEdit } from "../../lib/useCanEdit";
import { useLeaveGuard } from "../../lib/useLeaveGuard";
import { useUnits } from "../../lib/useUnits";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { LocationConditionsFields } from "./LocationConditionsFields";
import { PlaceNotFound } from "./PlaceNotFound";
import type { LocationFormValues } from "./locationForm";
import { useForm } from "../../lib/useForm";

/** Create a location (`.../locations/new`) or edit one (`.../locations/:locationId/edit`). */
export function LocationFormPage() {
  const { t } = useTranslation();
  const params = useParams();
  const siteId = Number(params.siteId);
  const locationId = params.locationId ? Number(params.locationId) : null;
  const found = useLocation(siteId, locationId ?? -1);
  const canEdit = useCanEdit();
  const sitePath = `/places/${String(siteId)}`;

  if (!canEdit) {
    return <Navigate to={sitePath} replace />;
  }
  if (found.isPending) {
    return <FullPageLoader />;
  }
  if (!found.site || (locationId !== null && !found.data)) {
    return <PlaceNotFound query={found} title={t("places.locationNotFound")} />;
  }
  return <LocationForm site={found.site} location={found.data} />;
}

function LocationForm({ site, location }: { site: Site; location?: Location }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const units = useUnits();
  const applyFieldErrors = useApplyFieldErrors();
  const createLocation = useCreateLocation(site.id);
  const updateLocation = useUpdateLocation(location?.id ?? 0);
  const deleteLocation = useDeleteLocation();
  const save = location ? updateLocation : createLocation;
  const sitePath = `/places/${String(site.id)}`;
  // The place's page: the Places tab itself when it's the only place.
  const siteHome = useSiteHome(site.id);
  const toDisplay = (celsius: number | null | undefined) =>
    celsius === null || celsius === undefined ? "" : celsiusToDisplay(celsius, units);

  const form = useForm<LocationFormValues>({
    initialValues: {
      name: location?.name ?? "",
      kind: location?.kind ?? "indoor",
      temperature_min: toDisplay(location?.temperature_min_c),
      temperature_max: toDisplay(location?.temperature_max_c),
      humidity: location?.humidity ?? null,
      exposure: location?.exposure ?? null,
      bed_type: location?.bed_type ?? null,
      window: null,
      bed_width: location?.bed_width_cm ? cmToDisplay(location.bed_width_cm, units) : "",
      bed_length: location?.bed_length_cm ? cmToDisplay(location.bed_length_cm, units) : "",
    },
    validate: { name: isNotEmpty(t("validation.required")) },
  });
  const leaveGuard = useLeaveGuard(form.isDirty);
  const toCelsius = (value: number | "") => (value === "" ? null : displayToCelsius(value, units));
  const toCm = (value: number | "") => (value === "" ? null : displayToCm(value, units));

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      const body = {
        name: values.name,
        kind: values.kind,
        temperature_min_c: toCelsius(values.temperature_min),
        temperature_max_c: toCelsius(values.temperature_max),
        humidity: values.humidity,
        exposure: values.exposure,
        bed_type: values.bed_type,
        bed_width_cm: values.bed_type ? toCm(values.bed_width) : null,
        bed_length_cm: values.bed_type ? toCm(values.bed_length) : null,
      };
      const saved = location
        ? await updateLocation.mutateAsync(body)
        : await createLocation.mutateAsync({
            ...body,
            direction: values.kind === "indoor" ? values.window || null : null,
          });
      leaveGuard.allowLeave();
      await navigate(`${sitePath}/locations/${String(saved.id)}`);
    } catch (error) {
      // The API names the temperature fields in °C; the form shows the person's units.
      applyFieldErrors(form, error, {
        temperature_min_c: "temperature_min",
        temperature_max_c: "temperature_max",
        bed_width_cm: "bed_width",
        bed_length_cm: "bed_length",
      });
    }
  });

  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={location ? t("places.editLocation") : t("places.newLocation")}
          back={{ to: siteHome, label: site.name }}
        />
        <Paper withBorder radius="lg" p="lg">
          <form onSubmit={handleSubmit} noValidate>
            <Stack gap="md">
              <ErrorAlert error={save.error} />
              <TextInput
                label={t("places.locationName")}
                placeholder={t("places.locationNamePlaceholder")}
                withAsterisk
                aria-required
                {...form.getInputProps("name")}
              />
              <Stack gap={4}>
                <Text size="sm" fw={500} id="kind-label">
                  {t("places.kind")}
                </Text>
                <SegmentedControl
                  aria-labelledby="kind-label"
                  fullWidth
                  data={[
                    { value: "indoor", label: t("places.indoor") },
                    { value: "outdoor", label: t("places.outdoor") },
                  ]}
                  {...form.getInputProps("kind")}
                />
                {form.errors.kind && (
                  <Text size="xs" c="var(--mantine-color-error)">
                    {form.errors.kind}
                  </Text>
                )}
              </Stack>
              <LocationConditionsFields form={form} isNew={!location} />
              <FormActions
                saving={save.isPending}
                cancelTo={location ? `${sitePath}/locations/${String(location.id)}` : siteHome}
                extra={
                  location && (
                    <ConfirmDeleteButton
                      label={t("places.deleteLocation")}
                      title={t("places.deleteLocationTitle", { name: location.name })}
                      message={t("places.deleteLocationConfirm")}
                      onConfirm={async () => {
                        await deleteLocation.mutateAsync(location.id);
                        notifications.show({
                          message: t("places.locationDeleted", { name: location.name }),
                        });
                        leaveGuard.allowLeave();
                        await navigate(siteHome);
                      }}
                    />
                  )
                }
              />
            </Stack>
          </form>
        </Paper>
        <LeaveDialog blocker={leaveGuard.blocker} />
      </Stack>
    </Container>
  );
}
