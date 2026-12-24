import { Button, Paper, Select, Stack, Text, TextInput } from "@mantine/core";
import { isEmail } from "@mantine/form";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type InvitationCreated,
  type Role,
  useCreateInvitation,
  useInvitations,
} from "../../api/accounts";
import { CopyableLink } from "../../components/CopyableLink";
import { ErrorAlert } from "../../components/ErrorAlert";
import { LeaveDialog } from "../../components/LeaveDialog";
import { useLeaveGuard } from "../../lib/useLeaveGuard";
import { useRoleOptions } from "./useRoleOptions";
import { useForm } from "../../lib/useForm";

export function InviteForm() {
  const { t } = useTranslation();
  const roleOptions = useRoleOptions();
  const createInvitation = useCreateInvitation();
  const [created, setCreated] = useState<InvitationCreated | null>(null);
  // Not once it's revoked, or used: its link no longer works. Only a list loaded since it was
  // made can tell.
  const pending = useInvitations(true);
  const works =
    !pending.data ||
    (createInvitation.isSuccess && pending.dataUpdatedAt <= createInvitation.submittedAt) ||
    pending.data.some((each) => each.id === created?.id);
  const form = useForm<{ email: string; role: Role }>({
    initialValues: { email: "", role: "gardener" },
    validate: { email: isEmail(t("validation.email")) },
  });
  // An email typed but no invitation made: ask before leaving, since nobody was invited yet.
  const leaveGuard = useLeaveGuard(() => form.getValues().email.trim() !== "");

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      setCreated(await createInvitation.mutateAsync(values));
      form.reset();
    } catch {
      // The error is shown by ErrorAlert.
    }
  });

  return (
    <Stack gap="sm">
      <form onSubmit={handleSubmit} noValidate>
        <Stack gap="sm">
          <ErrorAlert error={createInvitation.error} />
          <TextInput
            label={t("household.inviteEmail")}
            type="email"
            withAsterisk
            aria-required
            {...form.getInputProps("email")}
          />
          <Select
            label={t("household.role")}
            data={roleOptions}
            allowDeselect={false}
            description={t(`roles.${form.getValues().role}Description`)}
            {...form.getInputProps("role")}
          />
          <Button
            type="submit"
            loading={createInvitation.isPending}
            style={{ alignSelf: "flex-start" }}
          >
            {t("household.sendInvitation")}
          </Button>
        </Stack>
      </form>
      <LeaveDialog
        blocker={leaveGuard.blocker}
        title={t("household.inviteNotSentTitle")}
        message={t("household.inviteNotSent", { button: t("household.sendInvitation") })}
      />
      {created && works && (
        <Paper withBorder radius="md" p="md" bg="var(--mantine-color-green-light)" role="status">
          <Stack gap="xs">
            <Text fw={500}>{t("household.invitationCreated")}</Text>
            <Text size="sm">
              {created.email_sent
                ? t("household.invitationEmailed", { email: created.email })
                : t("household.invitationNotEmailed", { email: created.email })}
            </Text>
            <CopyableLink url={created.url} label={t("household.invitationCreated")} />
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
