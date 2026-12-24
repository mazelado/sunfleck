import { Button, Group, Stack, TextInput } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useCameUp } from "../../api/garden";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { todayIso } from "../../lib/dates";
import { useForm } from "../../lib/useForm";

/** "They're up": the day the seedlings came up, today unless changed. */
export function CameUpDialog({
  plantId,
  plantName,
  sownOn,
  onClose,
}: {
  plantId: number;
  plantName: string;
  sownOn: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const applyFieldErrors = useApplyFieldErrors();
  const cameUp = useCameUp(plantId);
  const form = useForm({ initialValues: { came_up_on: todayIso() } });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await cameUp.mutateAsync(values.came_up_on);
      onClose();
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <Dialog onClose={onClose} title={t("comingUp.dialogTitle", { name: plantName })}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={cameUp.error} />
          <TextInput
            type="date"
            label={t("comingUp.cameUpOn")}
            withAsterisk
            aria-required
            min={sownOn}
            max={todayIso()}
            {...form.getInputProps("came_up_on")}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={cameUp.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Dialog>
  );
}
