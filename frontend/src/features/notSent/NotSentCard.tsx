import { Button, Group, Paper, Stack, Text, ThemeIcon } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Me } from "../../api/accounts";
import { useCareTypes } from "../../api/care";
import { forgetCare, type KeptCare, sendAgain } from "../../api/keptCare";
import { ConfirmDeleteButton } from "../../components/ConfirmDeleteButton";
import { focusHeading } from "../../lib/usePageHeadingFocus";
import { CareIcon } from "../care/icons";
import { TimelineWhen } from "../care/TimelineWhen";
import { useCareTypeName } from "../care/useCareTypeName";
import { useNotSentReason } from "./useNotSentReason";

/** One care Sunfleck refused: what, for which plants, when, and why. */
export function NotSentCard({ kept }: { kept: KeptCare }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { name, done } = useCareTypeName();
  const reason = useNotSentReason();
  const { body, at, id } = kept.care.care;
  const careType = useCareTypes().data?.find((type) => type.id === body.care_type_id);
  const plants = kept.care.plantNames.filter(Boolean).join(", ");
  const care = careType
    ? body.skipped
      ? t("notSent.skipped", { care: name(careType) })
      : done(careType)
    : null;
  const what = [care, plants].filter(Boolean).join(" · ");
  // The only plant it was for is gone: it would be refused each time.
  const cantBeSent = kept.notSent?.code === "plant_not_found" && kept.care.plantNames.length <= 1;
  const userId = queryClient.getQueryData<Me | null>(["me"])?.id;
  if (userId === undefined) return null;
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <ThemeIcon variant="light" radius="xl" size="lg" color="gray">
            <CareIcon icon={careType?.icon ?? ""} />
          </ThemeIcon>
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Text fw={500} style={{ overflowWrap: "anywhere" }}>
              {what}
            </Text>
            <TimelineWhen at={new Date(at).toISOString()} />
          </Stack>
        </Group>
        <Text size="sm">{reason(kept)}</Text>
        <Group gap="xs">
          {!cantBeSent && (
            <Button
              variant="light"
              aria-label={t("notSent.sendAgainFor", { care: what })}
              onClick={() => {
                sendAgain(queryClient, userId, kept);
                notifications.show({ message: t("notSent.sending") });
                // The card goes, with its buttons.
                focusHeading();
              }}
            >
              {t("notSent.sendAgain")}
            </Button>
          )}
          <ConfirmDeleteButton
            label={t("notSent.discard")}
            title={t("notSent.discardTitle")}
            message={t("notSent.discardMessage", { care: what })}
            onConfirm={() => {
              forgetCare(userId, id);
              // Once the question is closed, which goes with the card.
              setTimeout(focusHeading);
              return Promise.resolve();
            }}
          />
        </Group>
      </Stack>
    </Paper>
  );
}
