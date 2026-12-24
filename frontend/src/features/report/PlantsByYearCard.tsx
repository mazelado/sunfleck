import { Paper, Stack, Table, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { Report } from "../../api/report";

/** How many plants were added, given away and lost each year: a small table, newest first. */
export function PlantsByYearCard({ plants }: { plants: Report["plants"] }) {
  const { t, i18n } = useTranslation();
  const number = new Intl.NumberFormat(i18n.language);
  const unknown = plants.unknown_given_away + plants.unknown_lost;
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("report.plants.title")}
        </Title>
        <Table horizontalSpacing={6}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t("report.plants.year")}</Table.Th>
              <Table.Th ta="end">{t("report.plants.added")}</Table.Th>
              <Table.Th ta="end">{t("report.plants.givenAway")}</Table.Th>
              <Table.Th ta="end">{t("report.plants.lost")}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {plants.years.map((year) => (
              <Table.Tr key={year.year}>
                <Table.Td>{year.year}</Table.Td>
                <Table.Td ta="end">{number.format(year.added)}</Table.Td>
                <Table.Td ta="end">{number.format(year.given_away)}</Table.Td>
                <Table.Td ta="end">{number.format(year.lost)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        {unknown > 0 && (
          <Text size="sm" c="dimmed">
            {t("report.plants.unknown", {
              givenAway: number.format(plants.unknown_given_away),
              lost: number.format(plants.unknown_lost),
            })}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
