import { Anchor, Badge, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type SitterLink, useEndSitterLink, useSitterLinks } from "../../api/sitters";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { LoadError } from "../../components/LoadError";
import { formatDate } from "../plants/dates";
import { SitterLinkForm } from "./SitterLinkForm";

const STATUS_COLOR = { upcoming: "gray", open: "leaf", ended: "gray" } as const;

/**
 * Plant sitters, for Admins: a link for someone to do the plants' care while the household
 * is away, without an account; the links made, and ending one early.
 */
export function PlantSitters() {
  const { t } = useTranslation();
  const links = useSitterLinks();

  return (
    <Paper withBorder radius="lg" p="lg" id="sitters">
      <Stack gap="md">
        <Title order={2} fz="h4">
          {t("sitters.title")}
        </Title>
        <Text size="sm">{t("sitters.intro")}</Text>
        <Anchor component={Link} to="/away" size="sm" className="sunfleck-tall-link">
          {t("away.link")}
        </Anchor>
        <SitterLinkForm />
        <LoadError query={links} />
        {links.data?.items.length === 0 && (
          <Text size="sm" c="dimmed">
            {t("sitters.none")}
          </Text>
        )}
        {links.data?.items.map((link) => (
          <LinkRow key={link.id} link={link} />
        ))}
      </Stack>
    </Paper>
  );
}

function LinkRow({ link }: { link: SitterLink }) {
  const { t, i18n } = useTranslation();
  const end = useEndSitterLink();
  const ended = link.status === "ended";
  return (
    <Group justify="space-between" wrap="nowrap">
      <Stack gap={0} style={{ minWidth: 0 }}>
        <Group gap="xs" wrap="nowrap">
          <Text fw={500} truncate>
            {link.sitter_name}
          </Text>
          <Badge variant="light" color={STATUS_COLOR[link.status]} style={{ flexShrink: 0 }}>
            {t(`sitters.status.${link.status}`)}
          </Badge>
        </Group>
        <Text size="sm" c="dimmed">
          {t("sitters.days", {
            from: formatDate(link.starts_on, i18n.language),
            to: formatDate(link.ends_on, i18n.language),
          })}
        </Text>
      </Stack>
      <ConfirmDeleteButton
        label={ended ? t("sitters.remove") : t("sitters.end")}
        iconLabel={t(ended ? "sitters.removeFor" : "sitters.endFor", { name: link.sitter_name })}
        title={t(ended ? "sitters.removeTitle" : "sitters.endTitle", { name: link.sitter_name })}
        message={t(ended ? "sitters.removeMessage" : "sitters.endMessage", {
          name: link.sitter_name,
        })}
        onConfirm={async () => {
          await end.mutateAsync(link.id);
          notifications.show({
            message: t(ended ? "sitters.removed" : "sitters.linkEnded", { name: link.sitter_name }),
          });
        }}
      />
    </Group>
  );
}
