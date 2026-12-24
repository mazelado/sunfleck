import { Paper, SegmentedControl, Select, Stack, Switch, Text, TextInput } from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { type Me, useMe, useUpdateMe } from "../../api/accounts";
import { PageHeader } from "../../components/PageHeader";
import { FormActions } from "../../components/FormActions";
import { LANGUAGES, languageName } from "../../i18n";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { ProfilePicture } from "./ProfilePicture";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { useForm } from "../../lib/useForm";

/** Each language the app is translated into, by its own name. */
const LANGUAGE_OPTIONS = LANGUAGES.map((code) => ({ value: code, label: languageName(code) }));

export function ProfilePage() {
  const { t } = useTranslation();
  const me = useMe().data;
  if (!me) {
    return null;
  }
  return (
    <Stack gap="lg">
      <PageHeader
        title={t("profile.title")}
        back={{ to: "/settings", label: t("settings.title") }}
      />
      <ProfilePicture me={me} />
      <ProfileForm me={me} />
      <ChangePasswordForm />
    </Stack>
  );
}

function ProfileForm({ me }: { me: Me }) {
  const { t } = useTranslation();
  const updateMe = useUpdateMe();
  const form = useForm({
    initialValues: {
      display_name: me.display_name,
      locale: me.locale,
      unit_system: me.unit_system,
      milestones: me.milestones,
    },
    validate: { display_name: isNotEmpty(t("validation.required")) },
  });
  const applyFieldErrors = useApplyFieldErrors();

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await updateMe.mutateAsync(values);
      notifications.show({ color: "green", message: t("common.saved") });
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <Paper withBorder radius="lg" p="lg">
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <TextInput label={t("common.email")} value={me.email} readOnly />
          <TextInput
            label={t("common.displayName")}
            autoComplete="name"
            withAsterisk
            aria-required
            maxLength={150}
            {...form.getInputProps("display_name")}
          />
          <Select
            label={t("profile.language")}
            data={LANGUAGE_OPTIONS}
            allowDeselect={false}
            {...form.getInputProps("locale")}
          />
          <Stack gap={4}>
            <Text size="sm" fw={500} id="units-label">
              {t("profile.units")}
            </Text>
            <SegmentedControl
              aria-labelledby="units-label"
              fullWidth
              data={[
                { value: "metric", label: t("profile.metric") },
                { value: "imperial", label: t("profile.imperial") },
              ]}
              {...form.getInputProps("unit_system")}
            />
            <Text size="xs" c="dimmed">
              {form.getValues().unit_system === "imperial"
                ? t("profile.imperialHint")
                : t("profile.metricHint")}
            </Text>
          </Stack>
          <Switch
            label={t("profile.milestones")}
            description={t("profile.milestonesHelp")}
            {...form.getInputProps("milestones", { type: "checkbox" })}
          />
          <FormActions saving={updateMe.isPending} error={updateMe.error} />
        </Stack>
      </form>
    </Paper>
  );
}
