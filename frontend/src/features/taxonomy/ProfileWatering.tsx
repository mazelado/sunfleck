import { Box, Flex, Paper, SimpleGrid, Stack, Text, Title, VisuallyHidden } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { CareProfile } from "../../api/taxonomy";
import { TermText } from "../glossary/TermText";
import { letDryText } from "./letDryText";
import { restsIn, type Season, SEASONS, seasonOf } from "./months";

interface ProfileWateringProps {
  profile: CareProfile;
  /** Whether the household is in the southern hemisphere, which shifts the seasons. */
  southern: boolean;
}

/** How often to water this season, large, and how that compares with the rest of the year. */
export function ProfileWatering({ profile, southern }: ProfileWateringProps) {
  const { t } = useTranslation();
  const now = seasonOf(new Date().getMonth() + 1, southern);
  const intervals = profile.watering.interval_days;
  const shortest = Math.min(...Object.values(intervals).filter((days) => days !== null));
  const rests = (season: Season) => restsIn(season, profile.dormancy_months_north);
  const days = intervals[now];
  const resting = days === null && rests(now);

  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="lg">
        <Stack gap={4}>
          <Title order={2} fz="h4">
            {t(`guide.waterThisSeason.${now}`)}
          </Title>
          <Text fz="h2" fw={700} lh={1.2}>
            {resting
              ? t("guide.waterResting")
              : days === null
                ? t("guide.waterOnlyDry")
                : t("guide.waterEveryOne", { days })}
          </Text>
          {!resting && (
            <Text>
              <TermText text={letDryText(profile, t)} />
            </Text>
          )}
        </Stack>
        <Stack gap="xs">
          <Title order={3} fz="h5">
            {t("guide.seasonalWatering")}
          </Title>
          <SimpleGrid component="ul" role="list" cols={4} spacing="xs" m={0} p={0}>
            {SEASONS.map((season) => {
              const each = intervals[season];
              const current = season === now;
              return (
                <Stack
                  key={season}
                  component="li"
                  gap={4}
                  align="center"
                  p="xs"
                  bdrs="md"
                  bg={current ? "var(--mantine-color-leaf-light)" : undefined}
                  style={{ listStyle: "none" }}
                >
                  <Flex aria-hidden h="3rem" align="flex-end">
                    {each !== null && (
                      <Box
                        w="1rem"
                        h={`${String((shortest / each) * 100)}%`}
                        bg="blue.5"
                        bdrs="sm"
                      />
                    )}
                  </Flex>
                  <Text size="sm" fw={current ? 700 : 400}>
                    {t(`guide.seasons.${season}`)}
                    {current && <VisuallyHidden> {t("guide.seasonNow")}</VisuallyHidden>}
                  </Text>
                  <Text size={each === null ? "xs" : "lg"} fw={600} ta="center">
                    {each ?? t(rests(season) ? "guide.seasonResting" : "guide.seasonDrySpells")}
                  </Text>
                </Stack>
              );
            })}
          </SimpleGrid>
          <Text size="sm" c="dimmed">
            {t("guide.seasonBars")}
          </Text>
        </Stack>
      </Stack>
    </Paper>
  );
}
