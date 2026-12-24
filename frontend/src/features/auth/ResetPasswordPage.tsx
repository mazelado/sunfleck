import { Anchor, Button, Stack } from "@mantine/core";
import { isNotEmpty, matchesField } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";

import { usePasswordResetCheck, useResetPassword } from "../../api/accounts";
import { ApiError } from "../../api/errors";
import { AuthCard } from "../../components/AuthCard";
import { PasswordField } from "../../components/PasswordField";
import { ErrorAlert } from "../../components/ErrorAlert";
import { FullPageLoader } from "../../components/FullPageLoader";
import { LoadError } from "../../components/LoadError";
import { useApplyFieldErrors } from "./serverErrors";
import { useForm } from "../../lib/useForm";

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const applyFieldErrors = useApplyFieldErrors();
  const navigate = useNavigate();
  const { key = "" } = useParams();
  const check = usePasswordResetCheck(key);
  const resetPassword = useResetPassword();
  const form = useForm({
    initialValues: { password: "", confirm: "" },
    validate: {
      password: isNotEmpty(t("validation.required")),
      confirm: matchesField("password", t("validation.passwordsDiffer")),
    },
  });

  const handleSubmit = form.onSubmit(async ({ password }) => {
    try {
      await resetPassword.mutateAsync({ key, password });
      notifications.show({ color: "green", message: t("resetPassword.done") });
      await navigate("/", { replace: true });
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  if (check.isPending) return <FullPageLoader />;
  // Said before a new password is made up, not after.
  if (check.isError) {
    const used = check.error instanceof ApiError && check.error.code === "invalid_password_reset";
    return (
      <AuthCard title={used ? t("resetPassword.linkProblem") : t("resetPassword.title")}>
        {used ? (
          <>
            <ErrorAlert error={check.error} />
            <Button component={Link} to="/forgot-password">
              {t("resetPassword.newLink")}
            </Button>
          </>
        ) : (
          <LoadError query={check} />
        )}
        <Anchor component={Link} to="/sign-in" size="sm">
          {t("common.backToSignIn")}
        </Anchor>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("resetPassword.title")}>
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={resetPassword.error} />
          <PasswordField
            label={t("resetPassword.newPassword")}
            name="new-password"
            description={t("common.newPasswordHelp")}
            autoComplete="new-password"
            withAsterisk
            aria-required
            {...form.getInputProps("password")}
          />
          <PasswordField
            label={t("resetPassword.confirmPassword")}
            name="confirm-password"
            autoComplete="new-password"
            withAsterisk
            aria-required
            {...form.getInputProps("confirm")}
          />
          <Button type="submit" loading={resetPassword.isPending}>
            {t("resetPassword.submit")}
          </Button>
        </Stack>
      </form>
      <Anchor component={Link} to="/sign-in" size="sm">
        {t("common.backToSignIn")}
      </Anchor>
    </AuthCard>
  );
}
