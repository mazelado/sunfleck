import { ActionIcon, Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { IconBulb, IconPencil, IconSun, IconWindow } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import {
  type LightSource,
  type Location,
  type Site,
  useDeleteLightSource,
  useLocationLight,
} from "../../api/places";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useCanEdit } from "../../lib/useCanEdit";
import { describeLight, describeSun } from "./describe";
import { LightSourceForm } from "./LightSourceForm";
import { lightName } from "./roomLight";
import { SourceThroughYear } from "./SourceThroughYear";

interface Editing {
  kind: "window" | "grow_light";
  light?: LightSource;
}

/** Where a room's light comes from: indoors its windows and grow lights, outdoors its sun. */
export function LightCard({ site, location }: { site: Site; location: Location }) {
  const { t } = useTranslation();
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("places.light")}
        </Title>
        {location.kind === "indoor" ? (
          <IndoorLight site={site} location={location} />
        ) : (
          <OutdoorLight site={site} location={location} />
        )}
      </Stack>
    </Paper>
  );
}

function OutdoorLight({ site, location }: { site: Site; location: Location }) {
  const { t } = useTranslation();
  const canEdit = useCanEdit();
  const sun = describeSun(location, t);
  if (sun) {
    return <Text size="sm">{sun}</Text>;
  }
  return (
    <>
      <Text size="sm">{t("light.missingOutdoor", { name: location.name })}</Text>
      {canEdit && (
        <Button
          component={Link}
          to={`/places/${String(site.id)}/locations/${String(location.id)}/edit`}
          variant="light"
          leftSection={<IconSun size={16} />}
          style={{ alignSelf: "flex-start" }}
        >
          {t("light.setSun")}
        </Button>
      )}
    </>
  );
}

function IndoorLight({ site, location }: { site: Site; location: Location }) {
  const { t } = useTranslation();
  const canEdit = useCanEdit();
  const deleteLight = useDeleteLightSource();
  const [editing, setEditing] = useState<Editing>({ kind: "window" });
  const [opened, setOpened] = useState(false);
  const throughYear = useLocationLight(location.id, location.light_sources.length > 0);
  const open = (what: Editing) => {
    setEditing(what);
    setOpened(true);
  };
  return (
    <>
      {location.light_sources.length === 0 && (
        <>
          <Text size="sm">{t("places.noLight")}</Text>
          <Text size="sm" c="dimmed">
            {t("places.lightIntro")}
          </Text>
        </>
      )}
      <ErrorAlert error={deleteLight.error ?? throughYear.error} />
      {location.light_sources.map((light) => {
        const source = throughYear.data?.find((found) => found.id === light.id);
        return (
          <div key={light.id}>
            <LightRow
              light={light}
              onEdit={() => {
                open({ kind: light.kind, light });
              }}
              onDelete={() => deleteLight.mutateAsync(light.id)}
            />
            {(source ?? (throughYear.isPending && light.kind === "window")) && (
              <SourceThroughYear source={source} latitude={site.latitude} />
            )}
          </div>
        );
      })}
      {canEdit && (
        <Group gap="xs">
          <Button
            variant="light"
            size="xs"
            leftSection={<IconWindow size={14} />}
            onClick={() => {
              open({ kind: "window" });
            }}
          >
            {t("places.addWindow")}
          </Button>
          <Button
            variant="light"
            size="xs"
            leftSection={<IconBulb size={14} />}
            onClick={() => {
              open({ kind: "grow_light" });
            }}
          >
            {t("places.addGrowLight")}
          </Button>
        </Group>
      )}
      <LightSourceForm
        locationId={location.id}
        light={editing.light}
        kind={editing.kind}
        opened={opened}
        onClose={() => {
          setOpened(false);
        }}
      />
    </>
  );
}

function LightRow({
  light,
  onEdit,
  onDelete,
}: {
  light: LightSource;
  onEdit: () => void;
  onDelete: () => Promise<unknown>;
}) {
  const { t, i18n } = useTranslation();
  const canEdit = useCanEdit();
  const name = lightName(light, t);
  const Icon = light.kind === "window" ? IconWindow : IconBulb;
  return (
    <Group justify="space-between" wrap="nowrap" gap="sm" align="flex-start">
      <Group gap="sm" wrap="nowrap" miw={0}>
        <Icon size={22} aria-hidden style={{ flexShrink: 0 }} />
        <Stack gap={0} miw={0}>
          <Text fw={500} style={{ overflowWrap: "break-word" }}>
            {name}{" "}
            {!light.enabled && (
              <Text span size="xs" c="dimmed">
                ({t("places.off")})
              </Text>
            )}
          </Text>
          {describeLight(light, t, i18n.language).map((line) => (
            <Text key={line} size="sm" c="dimmed">
              {line}
            </Text>
          ))}
        </Stack>
      </Group>
      {canEdit && (
        // Far enough apart that their 44px on a touch screen don't overlap.
        <Group gap="md" wrap="nowrap">
          <ActionIcon
            variant="subtle"
            aria-label={t("places.editLight", { name })}
            onClick={onEdit}
          >
            <IconPencil size={18} />
          </ActionIcon>
          <ConfirmDeleteButton
            iconLabel={t("places.deleteLight", { name })}
            label={t("common.delete")}
            title={t("places.deleteLightTitle", { name })}
            message={t("places.deleteLightConfirm")}
            onConfirm={async () => {
              await onDelete();
            }}
          />
        </Group>
      )}
    </Group>
  );
}
