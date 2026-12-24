import { Button, Group, Stack, TextInput } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type Flowering, useUpdateFlowering } from "../../api/flowering";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { todayIso } from "../../lib/dates";
import { useForm } from "../../lib/useForm";

interface FinishFloweringDialogProps {
  plantId: number;
  plantName: string;
  flowering: Flowering;
  onClose: () => void;
}

/** Finished flowering: on which day, today unless changed. */
export function FinishFloweringDialog({
  plantId,
  plantName,
  flowering,
  onClose,
}: FinishFloweringDialogProps) {
  const { t } = useTranslation();
  const applyFieldErrors = useApplyFieldErrors();
  const update = useUpdateFlowering(plantId);
  const form = useForm({ initialValues: { ended_on: todayIso() } });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await update.mutateAsync({
        id: flowering.id,
        started_on: flowering.started_on,
        ended_on: values.ended_on,
        notes: flowering.notes,
      });
      onClose();
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <Dialog onClose={onClose} title={t("flowering.finishTitle", { name: plantName })}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={update.error} />
          <TextInput
            type="date"
            label={t("flowering.endedOn")}
            withAsterisk
            aria-required
            min={flowering.started_on}
            max={todayIso()}
            {...form.getInputProps("ended_on")}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={update.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Dialog>
  );
}
