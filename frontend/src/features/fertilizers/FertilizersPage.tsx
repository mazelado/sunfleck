import { ActionIcon, Badge, Button, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { IconPencil, IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { type Fertilizer, useFertilizers } from "../../api/fertilizers";
import { PageLoadError } from "../../components/PageLoadError";
import { FullPageLoader } from "../../components/FullPageLoader";
import { PageHeader } from "../../components/PageHeader";
import { useCanEdit } from "../../lib/useCanEdit";
import { AboutNpk } from "./AboutNpk";
import { FertilizerDialog } from "./FertilizerDialog";
import { BottleLine } from "./BottleLine";
import { FertilizerSummary } from "./FertilizerSummary";
import { formatNpk } from "./dose";

/** Settings → Fertilizers: the household's fertilizers, and what N-P-K means. */
export function FertilizersPage() {
  const { t, i18n } = useTranslation();
  const fertilizers = useFertilizers();
  const canEdit = useCanEdit();
  const [editing, setEditing] = useState<Fertilizer | "new" | null>(null);

  if (fertilizers.isPending) {
    return <FullPageLoader />;
  }
  if (!fertilizers.data) {
    return (
      <PageLoadError
        title={t("fertilizers.title")}
        back={{ to: "/settings", label: t("settings.title") }}
        query={fertilizers}
      />
    );
  }
  const all = fertilizers.data;

  return (
    <Stack gap="lg">
      <PageHeader
        title={t("fertilizers.title")}
        back={{ to: "/settings", label: t("settings.title") }}
        subtitle={t("fertilizers.intro")}
      />

      <Paper withBorder radius="lg" p="lg">
        <Stack gap="md">
          <Group justify="space-between">
            <Title order={2} fz="h4">
              {t("fertilizers.yours")}
            </Title>
            {canEdit && (
              <Button
                size="xs"
                variant="light"
                leftSection={<IconPlus size={14} />}
                onClick={() => {
                  setEditing("new");
                }}
              >
                {t("fertilizers.add")}
              </Button>
            )}
          </Group>
          {all.length === 0 && (
            <Text size="sm" c="dimmed">
              {t(canEdit ? "fertilizers.noneYet" : "fertilizers.noneYetViewer")}
            </Text>
          )}
          {all.map((fertilizer) => {
            const npk = formatNpk(fertilizer, i18n.language);
            return (
              <Group key={fertilizer.id} justify="space-between" wrap="nowrap" align="flex-start">
                <Stack gap={2}>
                  <Group gap="xs">
                    <Text fw={500}>{fertilizer.name}</Text>
                    {npk && (
                      <Badge variant="light" color="gray" size="sm">
                        {t("fertilizers.npkBadge", { npk })}
                      </Badge>
                    )}
                  </Group>
                  <FertilizerSummary fertilizer={fertilizer} />
                  <BottleLine fertilizer={fertilizer} canEdit={canEdit} />
                </Stack>
                {canEdit && (
                  <ActionIcon
                    variant="subtle"
                    aria-label={t("fertilizers.edit", { name: fertilizer.name })}
                    onClick={() => {
                      setEditing(fertilizer);
                    }}
                  >
                    <IconPencil size={18} />
                  </ActionIcon>
                )}
              </Group>
            );
          })}
        </Stack>
      </Paper>

      <AboutNpk />

      {editing && (
        <FertilizerDialog
          fertilizer={editing === "new" ? undefined : editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </Stack>
  );
}
