import { Alert, Anchor, Button, Code, Stack, Text, TextInput } from "@mantine/core";
import { isEmail } from "@mantine/form";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";

import { useRequestPasswordReset, useSetupStatus } from "../../api/accounts";
import { AuthCard } from "../../components/AuthCard";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useForm } from "../../lib/useForm";

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const requestReset = useRequestPasswordReset();
  const noEmail = useSetupStatus().data?.email_configured === false;
  const typed = (useLocation().state as { email?: string } | null)?.email ?? "";
  const form = useForm({
    initialValues: { email: typed },
    validate: { email: isEmail(t("validation.email")) },
  });

  const handleSubmit = form.onSubmit(async ({ email }) => {
    try {
      await requestReset.mutateAsync(email);
    } catch {
      // The error is shown by ErrorAlert.
    }
  });

  return (
    <AuthCard title={t("forgotPassword.title")}>
      {noEmail ? (
        <Stack gap="sm">
          <Text>{t("forgotPassword.noEmail")}</Text>
          <Text size="sm" c="dimmed">
            {t("forgotPassword.firstAccount")}
          </Text>
          <Code block style={{ whiteSpace: "pre-wrap" }}>
            docker compose run --rm sunfleck manage changepassword &lt;email&gt;
          </Code>
        </Stack>
      ) : requestReset.isSuccess ? (
        <Alert color="green" role="status">
          {t("forgotPassword.sent", { email: form.getValues().email })}
        </Alert>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap="sm">
            <Text c="dimmed">{t("forgotPassword.intro")}</Text>
            <ErrorAlert error={requestReset.error} />
            <TextInput
              label={t("common.email")}
              type="email"
              name="email"
              autoComplete="username"
              spellCheck={false}
              withAsterisk
              aria-required
              {...form.getInputProps("email")}
            />
            <Button type="submit" loading={requestReset.isPending}>
              {t("forgotPassword.submit")}
            </Button>
          </Stack>
        </form>
      )}
      <Anchor component={Link} to="/sign-in" size="sm">
        {t("common.backToSignIn")}
      </Anchor>
    </AuthCard>
  );
}
