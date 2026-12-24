import { Button, Group, NumberInput, Stack, Textarea, TextInput } from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import { type Seed, useDeleteSeed, useSaveSeed } from "../../api/garden";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { sentenceCase } from "../../lib/text";
import { useForm } from "../../lib/useForm";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { type ChosenSpecies, SpeciesPicker } from "../taxonomy/SpeciesPicker";
import { seedName } from "./seedPackets";

interface SeedFormValues {
  species: ChosenSpecies | null;
  name: string;
  variety: string;
  quantity: string;
  sow_by: number | "";
  notes: string;
}

/** Add seeds, or change or delete a packet. */
export function SeedForm({ seed, onClose }: { seed?: Seed; onClose: () => void }) {
  const { t } = useTranslation();
  const applyFieldErrors = useApplyFieldErrors();
  const save = useSaveSeed();
  const remove = useDeleteSeed();
  const form = useForm<SeedFormValues>({
    initialValues: {
      species: seed?.species ?? null,
      name: seed?.name ?? "",
      variety: seed?.variety ?? "",
      quantity: seed?.quantity ?? "",
      sow_by: seed?.sow_by ?? "",
      notes: seed?.notes ?? "",
    },
    validate: { name: isNotEmpty(t("validation.required")) },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await save.mutateAsync({
        id: seed?.id,
        body: {
          name: values.name,
          taxon_id: values.species?.id ?? null,
          variety: values.variety,
          quantity: values.quantity,
          sow_by: values.sow_by === "" ? null : values.sow_by,
          notes: values.notes,
        },
      });
      notifications.show({ message: t("seeds.saved", { name: values.name }) });
      onClose();
    } catch (error) {
      applyFieldErrors(form, error, { taxon_id: "species" });
    }
  });

  return (
    <Dialog onClose={onClose} title={seed ? t("seeds.editTitle") : t("seeds.add")}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={save.error} />
          <SpeciesPicker
            value={form.getValues().species}
            error={form.errors.species}
            description={t("seeds.speciesHelp")}
            placeholder={t("seeds.speciesPlaceholder")}
            onChange={(species) => {
              form.setFieldValue("species", species);
              // Name the seeds after their species, unless they have a name already.
              const name = species?.common_name ?? species?.scientific_name;
              if (name && !form.getValues().name.trim()) {
                form.setFieldValue("name", sentenceCase(name));
              }
            }}
          />
          <TextInput
            label={t("seeds.name")}
            placeholder={t("seeds.namePlaceholder")}
            withAsterisk
            aria-required
            {...form.getInputProps("name")}
          />
          <TextInput
            label={t("seeds.variety")}
            placeholder={t("seeds.varietyPlaceholder")}
            description={t("common.optional")}
            {...form.getInputProps("variety")}
          />
          <Group grow align="flex-start">
            <TextInput
              label={t("seeds.quantity")}
              placeholder={t("seeds.quantityPlaceholder")}
              description={t("common.optional")}
              {...form.getInputProps("quantity")}
            />
            <NumberInput
              label={t("seeds.sowByLabel")}
              description={t("common.optional")}
              min={2000}
              max={2100}
              {...form.getInputProps("sow_by")}
            />
          </Group>
          <Textarea
            label={t("seeds.notes")}
            description={t("common.optional")}
            autosize
            minRows={2}
            {...form.getInputProps("notes")}
          />
          <Group justify="space-between">
            {seed ? (
              <ConfirmDeleteButton
                label={t("seeds.delete")}
                title={t("seeds.deleteTitle", { name: seedName(seed) })}
                message={t("seeds.deleteConfirm")}
                onConfirm={async () => {
                  await remove.mutateAsync(seed.id);
                  notifications.show({ message: t("seeds.deleted", { name: seedName(seed) }) });
                  onClose();
                }}
              />
            ) : (
              <span />
            )}
            <Group ml="auto">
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
