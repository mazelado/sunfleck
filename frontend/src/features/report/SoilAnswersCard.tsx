import { Anchor, List, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Report } from "../../api/report";
import { answerCount } from "./reportText";

/**
 * How well Sunfleck predicts each plant's watering, from the soil answers: the best and
 * worst, and the plants that keep getting "too dry" or "still wet", each with a link.
 */
export function SoilAnswersCard({ report }: { report: Report }) {
  const { t } = useTranslation();
  const plantLink = (id: number, name: string) => (
    <Anchor component={Link} to={`/plants/${String(id)}`} fz="sm">
      {name}
    </Anchor>
  );
  const ranked = (title: string, plants: Report["best"]) =>
    plants.length > 0 && (
      <Stack gap={4}>
        <Title order={3} fz="sm">
          {title}
        </Title>
        <List size="sm" spacing={4}>
          {plants.map((plant) => (
            <List.Item key={plant.plant_id}>
              {plantLink(plant.plant_id, plant.nickname)}
              {": "}
              {t("report.soil.justRight", {
                count: answerCount(plant),
                right: plant.just_right,
              })}
            </List.Item>
          ))}
        </List>
      </Stack>
    );
  const trouble = report.trouble;
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("report.soil.title")}
        </Title>
        <Text size="sm" c="dimmed">
          {t("report.soil.intro")}
        </Text>
        {report.best.length === 0 && trouble.count === 0 && (
          <Text c="dimmed">{t("report.soil.none")}</Text>
        )}
        {ranked(t("report.soil.best"), report.best)}
        {ranked(t("report.soil.worst"), report.worst)}
        {trouble.count > 0 && (
          <Stack gap={4}>
            <Title order={3} fz="sm">
              {t("report.soil.trouble")}
            </Title>
            <List size="sm" spacing={4}>
              {trouble.items.map((plant) => (
                <List.Item key={`${String(plant.plant_id)}-${plant.answer}`}>
                  {plantLink(plant.plant_id, plant.nickname)}
                  {": "}
                  {t(`report.soil.keeps.${plant.answer === "still_wet" ? "stillWet" : "tooDry"}`, {
                    times: plant.times,
                    count: plant.of,
                  })}
                </List.Item>
              ))}
            </List>
            {trouble.count > trouble.items.length && (
              <Text size="sm" c="dimmed">
                {t("report.soil.more", { count: trouble.count - trouble.items.length })}
              </Text>
            )}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
