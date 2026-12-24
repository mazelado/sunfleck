import { Button, Checkbox, Group, Stack, Textarea, TextInput } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useStartFlowering } from "../../api/flowering";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { todayIso } from "../../lib/dates";
import { useForm } from "../../lib/useForm";

interface InFlowerDialogProps {
  plantId: number;
  plantName: string;
  onClose: () => void;
}

interface Values {
  started_on: string;
  finished: boolean;
  ended_on: string;
  notes: string;
}

/** In flower: since when, today unless changed. A time it flowered before can be entered with
 * its end too. */
export function InFlowerDialog({ plantId, plantName, onClose }: InFlowerDialogProps) {
  const { t } = useTranslation();
  const applyFieldErrors = useApplyFieldErrors();
  const start = useStartFlowering(plantId);
  const form = useForm<Values>({
    initialValues: { started_on: todayIso(), finished: false, ended_on: todayIso(), notes: "" },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await start.mutateAsync({
        started_on: values.started_on,
        ended_on: values.finished ? values.ended_on : null,
        notes: values.notes,
      });
      onClose();
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <Dialog onClose={onClose} title={t("flowering.startTitle", { name: plantName })}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={start.error} />
          <TextInput
            type="date"
            label={t("flowering.startedOn")}
            withAsterisk
            aria-required
            max={todayIso()}
            {...form.getInputProps("started_on")}
          />
          <Checkbox
            label={t("flowering.hasFinished")}
            {...form.getInputProps("finished", { type: "checkbox" })}
          />
          {form.values.finished && (
            <TextInput
              type="date"
              label={t("flowering.endedOn")}
              withAsterisk
              aria-required
              min={form.values.started_on}
              max={todayIso()}
              {...form.getInputProps("ended_on")}
            />
          )}
          <Textarea
            label={t("flowering.notes")}
            description={t("common.optional")}
            autosize
            minRows={2}
            {...form.getInputProps("notes")}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={start.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Dialog>
  );
}
