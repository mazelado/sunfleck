import { Anchor, Box, Collapse, Group, Stack, Text } from "@mantine/core";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import type { CareProfile } from "../../api/taxonomy";
import { formatNumber } from "../../lib/units";
import { TermText } from "../glossary/TermText";
import { lightPosition } from "./lightLevels";

/** The light a profile takes on a scale from shade to full sun, with the figures at a tap. */
export function LightNeeds({ light }: { light: CareProfile["light"] }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const figuresId = useId();
  const from = lightPosition(light.dli_min);
  const to = lightPosition(light.dli_max);
  return (
    <Stack gap={4} maw="22rem">
      {/* Only a picture: the level above says it in words, and the figures say it exactly. */}
      <Box aria-hidden pt={6}>
        <Box pos="relative" h={10} bg="var(--sunfleck-track)" bdrs="xl">
          <Box
            pos="absolute"
            h="100%"
            left={`${String(from)}%`}
            w={`${String(to - from)}%`}
            bg="yellow.5"
            bdrs="xl"
          />
          <Box
            pos="absolute"
            top={-3}
            left={`${String(lightPosition(light.dli_ideal))}%`}
            w={4}
            h={16}
            ml={-2}
            bg="var(--mantine-color-text)"
            bdrs="xl"
          />
        </Box>
        <Group justify="space-between" mt={4}>
          <Text size="xs" c="dimmed">
            {t("guide.lightScale.shade")}
          </Text>
          <Text size="xs" c="dimmed">
            {t("guide.lightScale.fullSun")}
          </Text>
        </Group>
      </Box>
      {light.outdoor_exposure.length > 0 && (
        <Text size="sm">
          {t("guide.outdoorExposure")}:{" "}
          {light.outdoor_exposure.map((exposure) => t(`guide.exposure.${exposure}`)).join(", ")}
        </Text>
      )}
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
        <Text size="sm" c="dimmed">
          <TermText
            text={t("guide.dli", {
              min: formatNumber(light.dli_min, i18n.language),
              max: formatNumber(light.dli_max, i18n.language),
              ideal: formatNumber(light.dli_ideal, i18n.language),
            })}
          />
        </Text>
      </Collapse>
    </Stack>
  );
}
