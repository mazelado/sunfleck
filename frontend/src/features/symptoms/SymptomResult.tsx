import { Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { SymptomRanking } from "../../api/symptoms";
import { CauseCard } from "./CauseCard";
import { uncheckedText } from "./signalText";
import { symptomNote } from "./symptomWords";

/** The likely causes of a symptom, ranked by the plant's data: the most likely first, if any. */
export function SymptomResult({
  ranking,
  plantName,
}: {
  ranking: SymptomRanking;
  plantName: string;
}) {
  const { t } = useTranslation();
  const [first, ...rest] = ranking.causes;
  const likely = ranking.most_likely !== null && first !== undefined;
  const unchecked = uncheckedText(ranking.unchecked, t);
  const note = symptomNote(ranking.symptom, t);
  return (
    <Stack gap="md" aria-live="polite">
      {note && <Text size="sm">{note}</Text>}
      <Title order={2} fz="h4">
        {likely
          ? t("symptomGuide.mostLikely", { plant: plantName })
          : ranking.causes.length === 1
            ? t("symptomGuide.theCause")
            : ranking.causes.some((cause) => cause.signals.length > 0)
              ? t("symptomGuide.fitsSeveral", { plant: plantName })
              : t("symptomGuide.cantTell", { plant: plantName })}
      </Title>
      {likely ? (
        <>
          <CauseCard cause={first} plantName={plantName} />
          {rest.length > 0 && (
            <Title order={2} fz="h4">
              {t("symptomGuide.alsoPossible")}
            </Title>
          )}
          {rest.map((cause) => (
            <CauseCard key={cause.key} cause={cause} plantName={plantName} />
          ))}
        </>
      ) : (
        ranking.causes.map((cause) => (
          <CauseCard key={cause.key} cause={cause} plantName={plantName} />
        ))
      )}
      {unchecked.length > 0 && (
        <Text size="sm" c="dimmed">
          {t("symptomGuide.couldntCheck", { what: unchecked })}
        </Text>
      )}
    </Stack>
  );
}
