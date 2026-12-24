import { Anchor, Collapse, SimpleGrid, Skeleton, Stack, Text } from "@mantine/core";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import type { SourceLight } from "../../api/places";
import { sentenceCase } from "../../lib/text";
import { cmToDisplay, formatNumber, lengthUnit } from "../../lib/units";
import { useUnits } from "../../lib/useUnits";
import { seasonOf } from "../taxonomy/months";
import { lightWord } from "./describe";

const SEASONS = ["spring", "summer", "autumn", "winter"] as const;

/**
 * The light of a window at a typical distance, or of a grow light: now, then the seasons in
 * words, with the numbers on request. While it loads it keeps its room, so the page doesn't jump.
 */
export function SourceThroughYear({
  source,
  latitude,
}: {
  source: SourceLight | undefined;
  latitude: number;
}) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const [open, setOpen] = useState(false);
  const figuresId = useId();
  const current = seasonOf(new Date().getMonth() + 1, latitude < 0);
  const word = (dli: number) => t(`light.words.${lightWord(dli)}`);
  const number = (dli: number) => formatNumber(dli, i18n.language);
  if (source && source.kind !== "window") {
    return (
      <Text size="sm" c="dimmed">
        {t("light.growLightAllYear", {
          light: word(source.dli.spring),
          dli: number(source.dli.spring),
        })}
      </Text>
    );
  }
  return (
    <Stack gap="xs" mt={4}>
      <Loading ready={Boolean(source)}>
        <Text size="sm">
          {source
            ? t("light.windowNow", {
                light: word(source.dli[current]),
                distance: `${String(cmToDisplay(source.distance_cm, units))} ${lengthUnit(units)}`,
              })
            : "…"}
        </Text>
      </Loading>
      <SimpleGrid
        component="ul"
        role="list"
        aria-label={t("light.throughYear")}
        cols={{ base: 2, xs: 4 }}
        spacing="xs"
        verticalSpacing={4}
        m={0}
        p={0}
        style={{ listStyle: "none" }}
      >
        {SEASONS.map((season) => (
          <li key={season}>
            <Text size="xs" c="dimmed">
              {sentenceCase(t(`spots.seasons.${season}`))}
              {season === current && ` (${t("light.now")})`}
            </Text>
            <Loading ready={Boolean(source)}>
              <Text size="sm" fw={season === current ? 600 : undefined}>
                {source ? word(source.dli[season]) : "…"}
              </Text>
            </Loading>
          </li>
        ))}
      </SimpleGrid>
      <Anchor
        component="button"
        type="button"
        size="sm"
        className="sunfleck-text-button"
        aria-expanded={open}
        aria-controls={figuresId}
        onClick={() => {
          setOpen((was) => !was);
        }}
        style={{ alignSelf: "flex-start" }}
      >
        {t("guide.exactFigures")}
      </Anchor>
      <Collapse expanded={open} id={figuresId}>
        {source && (
          <Text size="sm" c="dimmed">
            {t("light.seasonValues", {
              spring: number(source.dli.spring),
              summer: number(source.dli.summer),
              autumn: number(source.dli.autumn),
              winter: number(source.dli.winter),
            })}
          </Text>
        )}
      </Collapse>
    </Stack>
  );
}

function Loading({ ready, children }: { ready: boolean; children: ReactNode }) {
  return ready ? children : <Skeleton>{children}</Skeleton>;
}
