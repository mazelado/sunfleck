import { Button, Group, SegmentedControl, Stack, Text, TextInput } from "@mantine/core";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { type Sowing, useSaveSowing } from "../../api/garden";
import { Dialog } from "../../components/Dialog";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { todayIso } from "../../lib/dates";
import { useForm } from "../../lib/useForm";

interface SowingFormValues {
  sown_on: string;
  where: "indoors" | "outdoors";
}

/** When and where a plant was sown: added by hand, or changed. */
export function SowingDialog({
  plantId,
  plantName,
  sowing,
  onClose,
}: {
  plantId: number;
  plantName: string;
  sowing: Sowing | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const whereLabel = useId();
  const applyFieldErrors = useApplyFieldErrors();
  const save = useSaveSowing(plantId);
  const form = useForm<SowingFormValues>({
    initialValues: {
      sown_on: sowing?.sown_on ?? todayIso(),
      where: sowing && !sowing.indoors ? "outdoors" : "indoors",
    },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await save.mutateAsync({ sown_on: values.sown_on, indoors: values.where === "indoors" });
      onClose();
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <Dialog onClose={onClose} title={t("sowing.dialogTitle", { name: plantName })}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={save.error} />
          <TextInput
            type="date"
            label={t("sowing.sownOn")}
            withAsterisk
            aria-required
            max={todayIso()}
            {...form.getInputProps("sown_on")}
          />
          <Stack gap={4}>
            <Text size="sm" fw={500} id={whereLabel}>
              {t("sowing.where")}
            </Text>
            <SegmentedControl
              aria-labelledby={whereLabel}
              fullWidth
              orientation="vertical"
              data={[
                { value: "indoors", label: t("sowing.indoors") },
                { value: "outdoors", label: t("sowing.outdoors") },
              ]}
              {...form.getInputProps("where")}
            />
          </Stack>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={save.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Dialog>
  );
}
