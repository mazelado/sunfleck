import { Button, Stack, Text } from "@mantine/core";
import { IconCompass } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Direction } from "../../api/places";
import { compassAvailable, CompassError, headingToDirection, readHeading } from "../../lib/compass";

type CompassState = "idle" | "reading" | "found" | "denied" | "noReading";

/**
 * Fills in a window's direction from the phone's compass, on phones and tablets over HTTPS.
 * The result is put in the direction field, where it can still be changed.
 */
export function CompassButton({ onDirection }: { onDirection: (direction: Direction) => void }) {
  const { t } = useTranslation();
  const [state, setState] = useState<CompassState>("idle");
  const [found, setFound] = useState<Direction | null>(null);
  const [available] = useState(compassAvailable);
  if (!available) return null;

  async function read() {
    setState("reading");
    try {
      const direction = headingToDirection(await readHeading());
      setFound(direction);
      onDirection(direction);
      setState("found");
    } catch (error) {
      setState(error instanceof CompassError ? error.problem : "noReading");
    }
  }

  const message =
    state === "found" && found
      ? t("places.compassFound", { direction: t(`directions.${found}`) })
      : state === "denied"
        ? t("places.compassDenied")
        : state === "noReading"
          ? t("places.compassNoReading")
          : "";

  return (
    <Stack gap={4} align="flex-start">
      <Button
        variant="light"
        size="xs"
        leftSection={<IconCompass size="1rem" aria-hidden />}
        loading={state === "reading"}
        onClick={() => void read()}
      >
        {t("places.compassUse")}
      </Button>
      <Text size="xs" c="dimmed">
        {t("places.compassHow")}
      </Text>
      <Text size="sm" role="status">
        {message}
      </Text>
    </Stack>
  );
}
