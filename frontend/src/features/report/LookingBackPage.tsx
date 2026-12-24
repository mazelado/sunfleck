import { Container, Loader, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useWorthALook } from "../../api/findings";
import { useHouseholdReport } from "../../api/report";
import { EmptyState } from "../../components/EmptyState";
import { LoadError } from "../../components/LoadError";
import { PageHeader } from "../../components/PageHeader";
import { useCanEdit } from "../../lib/useCanEdit";
import { CareLogCard } from "./CareLogCard";
import { MilestonesCard } from "./MilestonesCard";
import { OnTimeCard } from "./OnTimeCard";
import { PlantsByYearCard } from "./PlantsByYearCard";
import { SoilAnswersCard } from "./SoilAnswersCard";
import { UsageCard } from "./UsageCard";
import { WorthALookCard } from "./WorthALookCard";

/**
 * Looking back: the household's care over the last 12 months, as plain facts. No streaks,
 * scores or badges, and nothing about who did what.
 */
export function LookingBackPage() {
  const { t } = useTranslation();
  const report = useHouseholdReport();
  // Waited for too: it comes first, and would push the rest down when it arrives.
  const canEdit = useCanEdit();
  const found = useWorthALook(canEdit);
  const loading = report.isPending || (canEdit && found.isPending);
  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={t("report.title")}
          subtitle={t("report.intro")}
          back={{ to: "/plants", label: t("nav.plants") }}
        />
        <LoadError query={report} />
        {loading && <Loader role="status" aria-label={t("common.loading")} mx="auto" />}
        {/* First, so it's seen: what's worth a look now, before the year looking back. */}
        {!loading && report.data && <WorthALookCard />}
        {!loading && report.data && !report.data.ready && (
          <EmptyState illustration="plant">{t("report.notYet")}</EmptyState>
        )}
        {!loading && report.data?.ready && (
          <>
            <OnTimeCard months={report.data.months} />
            <SoilAnswersCard report={report.data} />
            <UsageCard usage={report.data.usage} />
            <PlantsByYearCard plants={report.data.plants} />
          </>
        )}
        {!loading && report.data && <MilestonesCard />}
        {!loading && report.data && <CareLogCard />}
      </Stack>
    </Container>
  );
}
