import { Group, Paper, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useInvitations, useRevokeInvitation } from "../../api/accounts";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { ErrorAlert } from "../../components/ErrorAlert";

// --- Invitations ------------------------------------------------------------------------------

export function Invitations() {
  const { t, i18n } = useTranslation();
  const invitations = useInvitations(true);
  const revoke = useRevokeInvitation();
  const dateFormat = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="md">
        <Title order={2} fz="h4">
          {t("household.invitations")}
        </Title>
        <ErrorAlert error={invitations.error} />
        {invitations.data?.length === 0 && (
          <Text size="sm" c="dimmed">
            {t("household.noInvitations")}
          </Text>
        )}
        {invitations.data?.map((invitation) => (
          <Group key={invitation.id} justify="space-between" wrap="nowrap">
            <Stack gap={0} style={{ minWidth: 0 }}>
              <Text truncate>{invitation.email}</Text>
              <Text size="sm" c="dimmed">
                {t(`roles.${invitation.role}`)} ·{" "}
                {t("household.invitationExpires", {
                  date: dateFormat.format(new Date(invitation.expires_at)),
                })}
              </Text>
            </Stack>
            <ConfirmDeleteButton
              label={t("household.revokeButton")}
              iconLabel={t("household.revoke", { email: invitation.email })}
              title={t("household.revokeTitle", { email: invitation.email })}
              message={t("household.revokeConfirm")}
              onConfirm={async () => {
                await revoke.mutateAsync(invitation.id);
                notifications.show({ message: t("household.revoked") });
              }}
            />
          </Group>
        ))}
      </Stack>
    </Paper>
  );
}
