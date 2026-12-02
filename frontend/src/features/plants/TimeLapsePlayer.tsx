import { AspectRatio, Button, Group, Image, Slider, Stack, Text } from "@mantine/core";
import { useReducedMotion } from "@mantine/hooks";
import { IconPlayerPause, IconPlayerPlay } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { Photo } from "../../api/plants";
import { formatDateTime } from "./dates";
import { PlantCover } from "./PlantImage";
import { FRAME_MS, REDUCED_MOTION_FRAME_MS } from "./timeLapse";

/**
 * A plant's photos one after another, oldest first: **Play** and **Pause**, and a slider to
 * go to any one. Thumbnails while playing, to stay light on a phone, and the whole photo
 * (with its crop) when paused. It never starts on its own, and with reduced motion it steps
 * once a second.
 */
export function TimeLapsePlayer({ photos }: { photos: Photo[] }) {
  const { t, i18n } = useTranslation();
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = photos.length - 1;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(
      () => {
        if (index >= last) {
          setPlaying(false);
        } else {
          setIndex(index + 1);
        }
      },
      reducedMotion ? REDUCED_MOTION_FRAME_MS : FRAME_MS,
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [playing, index, last, reducedMotion]);

  // The next thumbnail, fetched ahead so the next step doesn't wait for it.
  const next = photos[index + 1];
  useEffect(() => {
    if (next) new window.Image().src = next.thumbnail_url;
  }, [next]);

  const photo = photos[index];
  if (!photo) {
    return null;
  }
  const date = (shown: Photo) => formatDateTime(shown.taken_at, i18n.language);
  const alt = photo.caption || t("plants.photoTakenOn", { date: date(photo) });
  return (
    <Stack gap="sm">
      {playing ? (
        <AspectRatio ratio={4 / 3}>
          <Image src={photo.thumbnail_url} alt={alt} radius="lg" fit="cover" />
        </AspectRatio>
      ) : (
        <PlantCover photo={photo} alt={alt} />
      )}
      <Text ta="center" fw={500}>
        {date(photo)}
      </Text>
      <Slider
        min={0}
        max={last}
        step={1}
        value={index}
        label={null}
        thumbLabel={t("plants.timeLapse.which")}
        thumbValueText={(value) => {
          const shown = photos[value];
          return shown ? date(shown) : "";
        }}
        onChange={(value) => {
          setPlaying(false);
          setIndex(value);
        }}
      />
      <Group justify="center">
        <Button
          variant="light"
          leftSection={playing ? <IconPlayerPause size={16} /> : <IconPlayerPlay size={16} />}
          onClick={() => {
            if (!playing && index >= last) setIndex(0);
            setPlaying(!playing);
          }}
        >
          {playing ? t("plants.timeLapse.pause") : t("plants.timeLapse.play")}
        </Button>
      </Group>
    </Stack>
  );
}
