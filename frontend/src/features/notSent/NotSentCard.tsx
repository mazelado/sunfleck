import { Button, Card, Group, Stack, Text, ThemeIcon } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Me } from "../../api/accounts";
import { useCareTypes } from "../../api/care";
import { forgetCare, type KeptCare, sendAgain } from "../../api/keptCare";
import { CareIcon } from "../care/icons";
import { TimelineWhen } from "../care/TimelineWhen";
import { useCareTypeName } from "../care/useCareTypeName";
import { useNotSentReason } from "./useNotSentReason";

/** One care Sunfleck refused: what, for which plants, when, and why. */
export function NotSentCard({ kept }: { kept: KeptCare }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { done } = useCareTypeName();
  const reason = useNotSentReason();
  const { body, at, id } = kept.care.care;
  const careType = useCareTypes().data?.find((type) => type.id === body.care_type_id);
  const plants = kept.care.plantNames.filter(Boolean).join(", ");
  const userId = queryClient.getQueryData<Me | null>(["me"])?.id;
  if (userId === undefined) return null;
  return (
    <Card withBorder>
      <Stack gap="sm">
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <ThemeIcon variant="light" radius="xl" size="lg" color="gray">
            <CareIcon icon={careType?.icon ?? ""} />
          </ThemeIcon>
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Text fw={500}>
              {[careType ? done(careType) : null, plants].filter(Boolean).join(" · ")}
            </Text>
            <TimelineWhen at={new Date(at).toISOString()} />
          </Stack>
        </Group>
        <Text size="sm">{reason(kept)}</Text>
        <Group gap="xs">
          <Button
            variant="light"
            onClick={() => {
              sendAgain(queryClient, userId, kept);
            }}
          >
            {t("notSent.sendAgain")}
          </Button>
          <Button
            variant="subtle"
            color="red"
            onClick={() => {
              forgetCare(userId, id);
            }}
          >
            {t("notSent.discard")}
          </Button>
        </Group>
      </Stack>
    </Card>
  );
}
