import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { IconPlant } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type ComingUp as ComingUpData, type Sowing, useCameUp } from "../../api/garden";
import { ErrorAlert } from "../../components/ErrorAlert";
import { formatDate } from "../plants/dates";
import { daysBetween } from "./calendarDates";
import { CameUpDialog } from "./CameUpDialog";

/** Whether the seeds have come up: how long they usually take, **They're up**, and "Nothing
 * yet?" when it's been longer. Once up, the day it happened. */
export function ComingUp({
  plantId,
  plantName,
  sowing,
  comingUp,
  canEdit,
}: {
  plantId: number;
  plantName: string;
  sowing: Sowing;
  comingUp: ComingUpData | null | undefined;
  canEdit: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const notYet = useCameUp(plantId);
  const date = (iso: string) => formatDate(iso, i18n.language);
  const days = comingUp ? { min: comingUp.days[0] ?? 0, max: comingUp.days[1] ?? 0 } : null;

  if (sowing.came_up_on) {
    return (
      <Stack gap={4}>
        <ErrorAlert error={notYet.error} />
        <Group justify="space-between" wrap="nowrap" gap="xs">
          <Text size="sm">
            {t("comingUp.cameUp", {
              date: date(sowing.came_up_on),
              count: daysBetween(sowing.sown_on, sowing.came_up_on),
            })}
          </Text>
          {canEdit && !sowing.hardening_from && !sowing.planted_out_on && (
            <Button
              size="xs"
              variant="subtle"
              loading={notYet.isPending}
              onClick={() => {
                notYet.mutate(null);
              }}
            >
              {t("comingUp.notYet")}
            </Button>
          )}
        </Group>
      </Stack>
    );
  }
  if (!comingUp || !days) {
    return null;
  }
  return (
    <Stack gap={6}>
      {comingUp.late ? (
        <>
          <Text size="sm" fw={500}>
            {t("comingUp.nothingYet")}
          </Text>
          <Text size="sm">{t("comingUp.usually", days)}</Text>
          {comingUp.sow_by !== null && (
            <Text size="sm">{t("comingUp.oldSeeds", { year: comingUp.sow_by })}</Text>
          )}
          <Text size="sm">
            {t("comingUp.waysOn")}{" "}
            <Anchor component={Link} to="/plants/seeds" inherit>
              {t("comingUp.sowAgain")}
            </Anchor>
            {" · "}
            <Anchor component={Link} to={`/plants/${String(plantId)}/edit`} inherit>
              {t("comingUp.changeStatus")}
            </Anchor>
          </Text>
        </>
      ) : (
        <Text size="sm">
          {t("comingUp.expected", { ...days, date: date(comingUp.expected_by) })}
        </Text>
      )}
      {canEdit && (
        <Group>
          <Button
            size="xs"
            variant="light"
            leftSection={<IconPlant size={14} />}
            onClick={() => {
              setOpen(true);
            }}
          >
            {t("comingUp.theyreUp")}
          </Button>
        </Group>
      )}
      {open && (
        <CameUpDialog
          plantId={plantId}
          plantName={plantName}
          sownOn={sowing.sown_on}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </Stack>
  );
}
