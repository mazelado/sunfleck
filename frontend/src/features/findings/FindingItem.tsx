import { Anchor, List, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Finding, FindingResponseInput } from "../../api/findings";
import { RoutineOffer } from "../care/RoutineOffer";
import { FindingActions } from "./FindingActions";
import type { FindingWords } from "./findingText";
import { TRIABLE, triedLines } from "./triedText";

type FindingResponseCode = FindingResponseInput["code"];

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
  const { t, i18n } = useTranslation();
  const d = finding.details;
  const tried = finding.tried ? triedLines(finding.tried, t, i18n.language) : [];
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
      {tried.map((line) => (
        <Text key={line} size="sm" c="dimmed">
          {line}
        </Text>
      ))}
      {TRIABLE.has(finding.code) && (
        <FindingActions
          plantId={plantId}
          code={finding.code as FindingResponseCode}
          title={words.title}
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
