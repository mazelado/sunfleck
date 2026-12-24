import {
  Button,
  Group,
  NumberInput,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import {
  FERTILIZER_FORMS,
  type Fertilizer,
  type FertilizerForm,
  useDeleteFertilizer,
  useSaveFertilizer,
} from "../../api/fertilizers";
import { Dialog } from "../../components/Dialog";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useUnits } from "../../lib/useUnits";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { DoseFields } from "./DoseFields";
import { bottleUnit, doseIncomplete, initialValues, toInput } from "./fertilizerForm";
import { useForm } from "../../lib/useForm";

interface FertilizerDialogProps {
  /** The fertilizer to change; leave out to add one. */
  fertilizer?: Fertilizer;
  onClose: () => void;
}

/** A dialog to add or change one of the household's fertilizers. */
export function FertilizerDialog({ fertilizer, onClose }: FertilizerDialogProps) {
  const { t } = useTranslation();
  const units = useUnits();
  const save = useSaveFertilizer();
  const remove = useDeleteFertilizer();
  const applyFieldErrors = useApplyFieldErrors();
  const formLabel = useId();
  const form = useForm({
    initialValues: initialValues(fertilizer, units),
    validate: {
      name: isNotEmpty(t("validation.required")),
      dose: (_, all) => (doseIncomplete(all) ? t("fertilizers.doseIncomplete") : null),
    },
  });
  const values = form.getValues();
  // Mantine sends it along for finding the field, but its types don't say so.
  const { "data-path": dosePath } = form.getInputProps("dose") as { "data-path"?: string };
  const npk = (field: "nitrogen" | "phosphorus" | "potassium") => (
    <NumberInput
      label={t(`fertilizers.${field}`)}
      min={0}
      max={100}
      decimalScale={1}
      allowNegative={false}
      hideControls
      inputMode="decimal"
      {...form.getInputProps(field)}
    />
  );

  const handleSubmit = form.onSubmit(async (submitted) => {
    try {
      await save.mutateAsync({ id: fertilizer?.id, body: toInput(submitted) });
      onClose();
    } catch (error) {
      applyFieldErrors(form, error, { bottle_amount: "bottle" });
    }
  });

  return (
    <Dialog
      onClose={onClose}
      title={fertilizer ? t("fertilizers.edit", { name: fertilizer.name }) : t("fertilizers.new")}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={save.error} />
          <TextInput
            label={t("fertilizers.name")}
            placeholder={t("fertilizers.namePlaceholder")}
            withAsterisk
            aria-required
            maxLength={100}
            {...form.getInputProps("name")}
          />
          <Stack gap={4}>
            <Text size="sm" fw={500} id={formLabel}>
              {t("fertilizers.form")}
            </Text>
            <SegmentedControl
              aria-labelledby={formLabel}
              fullWidth
              data={FERTILIZER_FORMS.map((value) => ({
                value,
                label: t(`fertilizers.forms.${value}`),
              }))}
              {...form.getInputProps("form")}
              onChange={(value) => {
                form.setFieldValue("form", value as FertilizerForm);
              }}
            />
          </Stack>
          <Stack gap={4}>
            <Group grow gap="xs" align="flex-start">
              {npk("nitrogen")}
              {npk("phosphorus")}
              {npk("potassium")}
            </Group>
            <Text size="xs" c="dimmed">
              {t("fertilizers.npkHelp")}
            </Text>
          </Stack>
          {values.form === "liquid" && (
            <DoseFields
              value={values.dose}
              path={dosePath}
              error={(form.errors.dose ?? form.errors.dose_amount) as string | undefined}
              onChange={(dose) => {
                form.setFieldValue("dose", dose);
              }}
            />
          )}
          {values.form === "liquid" && (
            <NumberInput
              label={t("fertilizers.bottle", { unit: bottleUnit(values) })}
              description={t("fertilizers.bottleHelp")}
              min={1}
              max={100000}
              allowNegative={false}
              inputMode="decimal"
              {...form.getInputProps("bottle")}
            />
          )}
          {values.form === "slow_release" && (
            <NumberInput
              label={t("fertilizers.lastsWeeks")}
              description={t("fertilizers.lastsWeeksHelp")}
              min={1}
              max={52}
              allowDecimal={false}
              allowNegative={false}
              inputMode="numeric"
              {...form.getInputProps("lasts_weeks")}
            />
          )}
          <Textarea
            label={t("fertilizers.notes")}
            autosize
            minRows={2}
            maxLength={2000}
            {...form.getInputProps("notes")}
          />
          <Group justify="space-between">
            {fertilizer ? (
              <ConfirmDeleteButton
                label={t("fertilizers.delete", { name: fertilizer.name })}
                title={t("fertilizers.deleteTitle", { name: fertilizer.name })}
                message={t("fertilizers.deleteConfirm")}
                onConfirm={async () => {
                  await remove.mutateAsync(fertilizer.id);
                  notifications.show({
                    message: t("fertilizers.deleted", { name: fertilizer.name }),
                  });
                  onClose();
                }}
              />
            ) : (
              <span />
            )}
            <Group gap="xs">
              <Button variant="default" onClick={onClose}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" loading={save.isPending}>
                {t("common.save")}
              </Button>
            </Group>
          </Group>
        </Stack>
      </form>
    </Dialog>
  );
}
