import { Anchor, List, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Finding } from "../../api/findings";
import { RoutineOffer } from "../care/RoutineOffer";
import type { FindingWords } from "./findingText";

/** One finding: what the data shows, what to try, and (when asked) the numbers. */
export function FindingItem({
  finding,
  words,
  plantId,
  numbers,
}: {
  finding: Finding;
  words: FindingWords;
  plantId: number;
  numbers: boolean;
}) {
  const { t } = useTranslation();
  const d = finding.details;
  return (
    <Stack gap={4}>
      <Text fw={600} c={finding.good ? "teal" : undefined}>
        {words.title}
      </Text>
      <Text size="sm">{words.fact}</Text>
      {words.todo && (
        <Text size="sm">
          <Text span fw={500} inherit>
            {t("findings.try")}
          </Text>{" "}
          {words.todo}
        </Text>
      )}
      {finding.code === "at_limit" && (
        <Anchor component={Link} to={`/plants/${String(plantId)}/symptoms`} size="sm">
          {t("findings.at_limit.guide")}
        </Anchor>
      )}
      {finding.code === "routine" && (
        <RoutineOffer
          plantId={plantId}
          scheduleId={Number(d.schedule_id)}
          yourDays={Number(d.your_days)}
        />
      )}
      {numbers && (
        <List size="sm" c="dimmed" spacing={2}>
          {words.numbers.map((line) => (
            <List.Item key={line}>{line}</List.Item>
          ))}
        </List>
      )}
    </Stack>
  );
}
