import { todayIso } from "../../lib/dates";
import { Group, TextInput } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { awayDaysProblem, MAX_AWAY_DAYS } from "./awayDays";

interface AwayDaysFormProps {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}

/** The first and last day away. Changing either shows the plants for the new days at once. */
export function AwayDaysForm({ from, to, onChange }: AwayDaysFormProps) {
  const { t } = useTranslation();
  const problem = awayDaysProblem(from, to);
  const fromProblem = problem === "away.startsInThePast" ? t(problem) : null;
  const toProblem =
    problem && problem !== "away.startsInThePast" ? t(problem, { count: MAX_AWAY_DAYS }) : null;
  return (
    <Group align="flex-start">
      <TextInput
        type="date"
        // Side by side only where the whole date fits.
        style={{ flex: "1 1 8.5rem" }}
        label={t("away.firstDay")}
        min={todayIso()}
        withAsterisk
        aria-required
        value={from}
        error={fromProblem}
        onChange={(event) => {
          onChange(event.currentTarget.value, to);
        }}
      />
      <TextInput
        type="date"
        style={{ flex: "1 1 8.5rem" }}
        label={t("away.lastDay")}
        min={from}
        withAsterisk
        aria-required
        value={to}
        error={toProblem}
        onChange={(event) => {
          onChange(from, event.currentTarget.value);
        }}
      />
    </Group>
  );
}
