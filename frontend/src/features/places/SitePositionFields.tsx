import { Button, Center, Group, Loader, NumberInput, Stack, Text } from "@mantine/core";
import type { GetInputPropsReturnType } from "@mantine/form";
import { IconCurrentLocation } from "@tabler/icons-react";
import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";

// The map library is large, so it's only downloaded when a place's position is asked for.
const MapPicker = lazy(() => import("./MapPicker"));
/** The map's own height, so nothing moves when it arrives. */
const MAP_HEIGHT = 260;

/** Both coordinates in one text, as maps give them: "52.3702, 4.8952". */
const PAIR = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

interface SitePositionFieldsProps {
  latitude: number | "";
  longitude: number | "";
  /** Called with a position picked on the map or from the device, to six decimals. */
  onPick: (latitude: number, longitude: number) => void;
  /** Why it can't be saved yet, said once rather than at both coordinates. */
  problem?: string;
  latitudeProps: GetInputPropsReturnType;
  longitudeProps: GetInputPropsReturnType;
}

/** "Where is it?": a map to tap, the device's location, and the coordinates. */
export function SitePositionFields({
  latitude,
  longitude,
  onPick,
  problem,
  latitudeProps,
  longitudeProps,
}: SitePositionFieldsProps) {
  const { t } = useTranslation();
  const [locating, setLocating] = useState(false);
  const [locateFailed, setLocateFailed] = useState(false);

  function pick(lat: number, lng: number) {
    onPick(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
  }

  function locateMe() {
    setLocating(true);
    setLocateFailed(false);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        pick(position.coords.latitude, position.coords.longitude);
        setLocating(false);
      },
      () => {
        setLocateFailed(true);
        setLocating(false);
      },
      { timeout: 10_000 },
    );
  }

  return (
    <Stack gap="xs">
      <Text fw={500} size="sm">
        {t("places.whereIsIt")}
      </Text>
      <Text size="xs" c="dimmed">
        {t("places.whereHelp")}
      </Text>
      <Suspense
        fallback={
          <Center h={MAP_HEIGHT}>
            <Loader size="sm" role="status" aria-label={t("places.loadingMap")} />
          </Center>
        }
      >
        <MapPicker
          latitude={latitude === "" ? null : latitude}
          longitude={longitude === "" ? null : longitude}
          onPick={pick}
          label={t("places.mapLabel")}
        />
      </Suspense>
      {/* Browsers tell only pages on https (or this computer) where they are. */}
      {window.isSecureContext && "geolocation" in navigator && (
        <Button
          variant="light"
          leftSection={<IconCurrentLocation size={16} />}
          loading={locating}
          onClick={locateMe}
          style={{ alignSelf: "flex-start" }}
        >
          {t("places.useMyLocation")}
        </Button>
      )}
      {locateFailed && (
        <Text size="sm" c="var(--mantine-color-orange-light-color)" role="alert">
          {t("places.locationUnavailable")}
        </Text>
      )}
      {problem && (
        <Text size="sm" c="var(--mantine-color-error)">
          {problem}
        </Text>
      )}
      <Group
        grow
        align="flex-start"
        onPaste={(event) => {
          const pair = PAIR.exec(event.clipboardData.getData("text"));
          if (!pair) return;
          event.preventDefault();
          pick(Number(pair[1]), Number(pair[2]));
        }}
      >
        <NumberInput
          label={t("places.latitude")}
          min={-90}
          max={90}
          // A wrong number is said to be wrong when saving, not changed to 90 without a word.
          clampBehavior="none"
          decimalScale={6}
          withAsterisk
          aria-required
          {...latitudeProps}
        />
        <NumberInput
          label={t("places.longitude")}
          min={-180}
          max={180}
          clampBehavior="none"
          decimalScale={6}
          withAsterisk
          aria-required
          {...longitudeProps}
        />
      </Group>
    </Stack>
  );
}
