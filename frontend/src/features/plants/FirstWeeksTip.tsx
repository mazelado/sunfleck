import { Button, Stack, Text } from "@mantine/core";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { useCareTypes } from "../../api/care";
import type { Plant } from "../../api/plants";
import { type Schedule, useSchedules, useSoilSummary } from "../../api/schedules";
import { useCareProfile } from "../../api/taxonomy";
import { CareEventDialog } from "../care/CareEventDialog";
import { TermText } from "../glossary/TermText";

interface FirstWeeksTipProps {
  plant: Plant;
  /** Which of its first four weeks it is, from 1. */
  week: number;
  canEdit: boolean;
}

/** The tip for a new plant's week. */
export function FirstWeeksTip({ plant, week, canEdit }: FirstWeeksTipProps) {
  const { t } = useTranslation();
  if (week === 1) {
    return (
      <Tip title={t("firstWeeks.settling.title")}>
        {t("firstWeeks.settling.text", { name: plant.nickname })}
      </Tip>
    );
  }
  if (week === 2) return <SoilTip plant={plant} />;
  if (week === 3) return <PestsTip plant={plant} canEdit={canEdit} />;
  return <LearnedTip plant={plant} />;
}

function Tip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap={4}>
      <Text fw={500}>{title}</Text>
      <Text size="sm">{children}</Text>
    </Stack>
  );
}

function SoilTip({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  const profile = useCareProfile(plant.care_profile?.key ?? null).data;
  const letDry = profile?.watering.let_dry;
  return (
    <Tip title={t("firstWeeks.soil.title")}>
      {letDry ? (
        <TermText
          text={t("firstWeeks.soil.text", {
            name: plant.nickname,
            when: t(`guide.letDry.${letDry}`),
          })}
        />
      ) : (
        t("firstWeeks.soil.general")
      )}
    </Tip>
  );
}

function PestsTip({ plant, canEdit }: { plant: Plant; canEdit: boolean }) {
  const { t } = useTranslation();
  const [logging, setLogging] = useState(false);
  const check = useCareTypes().data?.find((type) => type.is_builtin && type.key === "pest_check");
  return (
    <Stack gap="xs">
      <Tip title={t("firstWeeks.pests.title")}>
        {t("firstWeeks.pests.text", { name: plant.nickname })}
      </Tip>
      {canEdit && check && (
        <Button
          variant="light"
          size="compact-sm"
          onClick={() => {
            setLogging(true);
          }}
          style={{ alignSelf: "flex-start" }}
        >
          {t("firstWeeks.pests.log")}
        </Button>
      )}
      {logging && check && (
        <CareEventDialog
          plantId={plant.id}
          careTypeId={check.id}
          onClose={() => {
            setLogging(false);
          }}
        />
      )}
    </Stack>
  );
}

function LearnedTip({ plant }: { plant: Plant }) {
  const { t } = useTranslation();
  const watering = useSchedules(plant.id).data?.find((each) => each.care_type.key === "water");
  return (
    <Tip title={t("firstWeeks.learned.title")}>
      {watering ? (
        <Answers schedule={watering} name={plant.nickname} />
      ) : (
        t("firstWeeks.learned.none", { name: plant.nickname })
      )}
    </Tip>
  );
}

function Answers({ schedule, name }: { schedule: Schedule; name: string }) {
  const { t } = useTranslation();
  const recent = useSoilSummary(schedule).data?.recent;
  if (!recent) return null;
  const count = recent.too_dry + recent.just_right + recent.still_wet;
  if (count === 0) return <>{t("firstWeeks.learned.none", { name })}</>;
  return (
    <>
      {t("firstWeeks.learned.answers", {
        count,
        justRight: recent.just_right,
        tooDry: recent.too_dry,
        stillWet: recent.still_wet,
        name,
      })}
    </>
  );
}
