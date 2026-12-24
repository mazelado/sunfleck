import {
  Alert,
  Button,
  Group,
  Paper,
  Select,
  Stack,
  Switch,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconBellOff } from "@tabler/icons-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { type NotificationPreferences, useUpdatePreferences } from "../../api/notifications";
import { LeaveDialog } from "../../components/LeaveDialog";
import { useLeaveGuard } from "../../lib/useLeaveGuard";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { useForm } from "../../lib/useForm";

interface PreferencesValues {
  digest_time: string;
  reminder: boolean;
  reminder_time: string;
  timezone: string;
}

interface Props {
  preferences: NotificationPreferences;
  /** Whether anything would be sent: without a channel, the times alone do nothing. */
  hasChannels: boolean;
}

export function PreferencesForm({ preferences, hasChannels }: Props) {
  const { t } = useTranslation();
  const update = useUpdatePreferences();
  const applyFieldErrors = useApplyFieldErrors();
  const timezones = useMemo(() => {
    const zones = Intl.supportedValuesOf("timeZone");
    return zones.includes(preferences.timezone) ? zones : [preferences.timezone, ...zones];
  }, [preferences.timezone]);
  const form = useForm<PreferencesValues>({
    initialValues: {
      digest_time: preferences.digest_time.slice(0, 5),
      reminder: preferences.reminder_time !== null,
      reminder_time: preferences.reminder_time?.slice(0, 5) ?? "19:00",
      timezone: preferences.timezone,
    },
    validate: {
      digest_time: (value) => (value ? null : t("validation.required")),
      reminder_time: (value, values) =>
        values.reminder && !value ? t("validation.required") : null,
    },
  });

  const leaveGuard = useLeaveGuard(() => form.isDirty());

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await update.mutateAsync({
        digest_time: values.digest_time,
        reminder_time: values.reminder ? values.reminder_time : null,
        timezone: values.timezone,
      });
      form.resetDirty();
      notifications.show({
        color: hasChannels ? undefined : "yellow",
        message: t(hasChannels ? "notifications.saved" : "notifications.savedNothingSent"),
      });
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <Paper withBorder radius="lg" p="lg">
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <Title order={2} fz="h4">
            {t("notifications.when")}
          </Title>
          {!hasChannels && (
            <Alert variant="light" color="yellow" icon={<IconBellOff />}>
              {t("notifications.nothingSent")}
            </Alert>
          )}
          <TextInput
            type="time"
            label={t("notifications.digestTime")}
            description={t("notifications.digestHelp")}
            withAsterisk
            aria-required
            {...form.getInputProps("digest_time")}
          />
          <Switch
            label={t("notifications.reminder")}
            description={t("notifications.reminderHelp")}
            {...form.getInputProps("reminder", { type: "checkbox" })}
          />
          {form.values.reminder && (
            <TextInput
              type="time"
              label={t("notifications.reminderTime")}
              withAsterisk
              aria-required
              {...form.getInputProps("reminder_time")}
            />
          )}
          <Select
            label={t("notifications.timezone")}
            data={timezones}
            searchable
            allowDeselect={false}
            {...form.getInputProps("timezone")}
          />
          <Group>
            <Button type="submit" loading={update.isPending}>
              {t("common.save")}
            </Button>
          </Group>
        </Stack>
      </form>
      <LeaveDialog blocker={leaveGuard.blocker} />
    </Paper>
  );
}
