import { Alert, Anchor, Button, Stack, Text, TextInput } from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";

import { useAcceptInvitation, useInvitationPreview, useMe } from "../../api/accounts";
import { ApiError } from "../../api/errors";
import { AuthCard } from "../../components/AuthCard";
import { PasswordField } from "../../components/PasswordField";
import { ErrorAlert } from "../../components/ErrorAlert";
import { FullPageLoader } from "../../components/FullPageLoader";
import { LoadError } from "../../components/LoadError";
import { useApplyFieldErrors } from "./serverErrors";
import { useForm } from "../../lib/useForm";

export function AcceptInvitationPage() {
  const { t } = useTranslation();
  const applyFieldErrors = useApplyFieldErrors();
  const navigate = useNavigate();
  const { token = "" } = useParams();
  const preview = useInvitationPreview(token);
  const accept = useAcceptInvitation(token);
  const me = useMe().data;
  const form = useForm({
    initialValues: { display_name: "", password: "" },
    validate: {
      display_name: isNotEmpty(t("validation.required")),
      password: isNotEmpty(t("validation.required")),
    },
  });

  if (preview.isPending) {
    return <FullPageLoader />;
  }
  if (preview.isError) {
    // Only then is the link at fault; otherwise it may be fine, and is worth trying again.
    const invalid =
      preview.error instanceof ApiError && preview.error.code === "invitation_invalid";
    return (
      <AuthCard title={t(invalid ? "invite.invalidTitle" : "invite.notLoaded")}>
        {invalid ? (
          <Alert color="orange" role="alert">
            {t("invite.invalid")}
          </Alert>
        ) : (
          <LoadError query={preview} />
        )}
        <Anchor component={Link} to="/sign-in" size="sm">
          {t("common.backToSignIn")}
        </Anchor>
      </AuthCard>
    );
  }

  const invitation = preview.data;
  const role = t(`roles.${invitation.role}`);
  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await accept.mutateAsync(values);
      await navigate("/", { replace: true });
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <AuthCard title={t("invite.title", { household: invitation.household_name })}>
      <Text c="dimmed">
        {invitation.invited_by
          ? t("invite.intro", { inviter: invitation.invited_by, role })
          : t("invite.introNoInviter", { role })}{" "}
        {t(`roles.${invitation.role}Description`)}.
      </Text>
      {me && <Alert color="orange">{t("invite.signedInAs", { name: me.display_name })}</Alert>}
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={accept.error} />
          {/* Read-only, not disabled: password managers save it with the new password. */}
          <TextInput
            label={t("common.email")}
            type="email"
            name="email"
            autoComplete="username"
            value={invitation.email}
            readOnly
          />
          <TextInput
            label={t("common.displayName")}
            name="name"
            autoComplete="name"
            withAsterisk
            aria-required
            {...form.getInputProps("display_name")}
          />
          <PasswordField
            label={t("common.password")}
            name="new-password"
            description={t("common.newPasswordHelp")}
            autoComplete="new-password"
            withAsterisk
            aria-required
            {...form.getInputProps("password")}
          />
          <Button type="submit" loading={accept.isPending}>
            {t("invite.submit")}
          </Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
