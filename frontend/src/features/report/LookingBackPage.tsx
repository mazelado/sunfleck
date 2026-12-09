import { Container, Loader, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { useHouseholdReport } from "../../api/report";
import { EmptyState } from "../../components/EmptyState";
import { ErrorAlert } from "../../components/ErrorAlert";
import { PageHeader } from "../../components/PageHeader";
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
  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={t("report.title")}
          subtitle={t("report.intro")}
          back={{ to: "/plants", label: t("nav.plants") }}
        />
        {report.isError && <ErrorAlert error={report.error} />}
        {report.isPending && <Loader role="status" aria-label={t("common.loading")} mx="auto" />}
        {/* First, so it's seen: what's worth a look now, before the year looking back. */}
        {report.data && <WorthALookCard />}
        {report.data && !report.data.ready && (
          <EmptyState illustration="plant">{t("report.notYet")}</EmptyState>
        )}
        {report.data?.ready && (
          <>
            <OnTimeCard months={report.data.months} />
            <SoilAnswersCard report={report.data} />
            <UsageCard usage={report.data.usage} />
            <PlantsByYearCard plants={report.data.plants} />
          </>
        )}
        {report.data && <MilestonesCard />}
        {report.data && <CareLogCard />}
      </Stack>
    </Container>
  );
}
