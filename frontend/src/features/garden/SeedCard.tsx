import { Badge, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { IconPencil, IconSeeding } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

import type { Seed } from "../../api/garden";
import { sentenceCase } from "../../lib/text";
import { isExpired, seedName } from "./seedPackets";

/** One packet: what's in it, **Sown**, at any time of the year, and editing it. */
export function SeedCard({
  seed,
  canEdit,
  onSown,
  onEdit,
}: {
  seed: Seed;
  canEdit: boolean;
  onSown: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const details = [
    seed.species && (seed.species.common_name ?? seed.species.scientific_name),
    seed.quantity,
    seed.sow_by !== null && t("seeds.sowBy", { year: seed.sow_by }),
  ].filter(Boolean);
  return (
    <Paper withBorder radius="lg" p="md">
      <Group justify="space-between" align="flex-start" gap="xs">
        <Stack gap={2} style={{ flex: "1 1 14rem", minWidth: 0 }}>
          <Group gap="xs">
            <Text fw={500} component="h3" fz="md" m={0} style={{ overflowWrap: "anywhere" }}>
              {seedName(seed)}
            </Text>
            {isExpired(seed) && (
              <Badge color="yellow" variant="light">
                {t("seeds.expired")}
              </Badge>
            )}
          </Group>
          {details.length > 0 && (
            <Text size="sm" c="dimmed">
              {details.map((detail) => sentenceCase(String(detail))).join(" · ")}
            </Text>
          )}
          {!seed.species && (
            <Text size="sm" c="dimmed">
              {t("seeds.noSpecies")}
            </Text>
          )}
          {seed.notes && (
            <Text size="sm" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {seed.notes}
            </Text>
          )}
        </Stack>
        {canEdit && (
          <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
            <Button
              variant="light"
              size="xs"
              leftSection={<IconSeeding size={14} />}
              onClick={onSown}
              aria-label={t("calendar.sownLabel", { name: seedName(seed) })}
            >
              {t("calendar.sown")}
            </Button>
            <Button
              variant="subtle"
              size="xs"
              leftSection={<IconPencil size={14} />}
              onClick={onEdit}
              aria-label={t("seeds.edit", { name: seedName(seed) })}
            >
              {t("common.edit")}
            </Button>
          </Group>
        )}
      </Group>
    </Paper>
  );
}
