import { Chip, Group, SegmentedControl, Select, Stack, Text, TextInput } from "@mantine/core";
import { isNotEmpty } from "@mantine/form";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import {
  type Direction,
  type LightSource,
  type Location,
  type Site,
  useAddRoom,
  useChangeRoom,
} from "../../api/places";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useApplyFieldErrors } from "../auth/serverErrors";
import { WelcomeStep } from "./WelcomeStep";
import { useForm } from "../../lib/useForm";

const DIRECTIONS: Direction[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

interface RoomValues {
  name: string;
  kind: "indoor" | "outdoor";
  window: "yes" | "no";
  direction: Direction | null;
}

/** A room or spot, with the window that lights it, if it has one. */
export interface Room {
  location: Location;
  light: LightSource | null;
}

interface RoomStepProps {
  site: Site;
  /** The room made in this flow, when coming back to change it. */
  room?: Room;
  step: number;
  of: number;
  onBack?: () => void;
  onDone: (room: Room) => void;
}

/**
 * "Which room or spot is the plant in?": its name, indoor or outdoor, and indoors whether a
 * window lights it and which way it faces, all on one screen (no window to add afterwards).
 */
export function RoomStep({ site, room, step, of, onBack, onDone }: RoomStepProps) {
  const { t } = useTranslation();
  const addRoom = useAddRoom(site.id);
  const changeRoom = useChangeRoom();
  const save = room ? changeRoom : addRoom;
  const applyFieldErrors = useApplyFieldErrors();
  const windowLabel = useId();
  const form = useForm<RoomValues>({
    initialValues: {
      name: room?.location.name ?? "",
      kind: room?.location.kind ?? "indoor",
      window: room && !room.light ? "no" : "yes",
      direction: room?.light?.direction ?? null,
    },
    validate: {
      name: isNotEmpty(t("validation.required")),
      direction: (value, all) =>
        all.kind === "indoor" && all.window === "yes" && !value
          ? t("welcome.room.directionNeeded")
          : null,
    },
  });
  const values = form.getValues();
  const withWindow = values.kind === "indoor" && values.window === "yes";

  const handleSubmit = form.onSubmit(async (submitted) => {
    const wanted = {
      name: submitted.name,
      kind: submitted.kind,
      direction: withWindow ? submitted.direction : null,
    };
    try {
      onDone(await (room ? changeRoom.mutateAsync({ room, wanted }) : addRoom.mutateAsync(wanted)));
    } catch (error) {
      applyFieldErrors(form, error);
    }
  });

  return (
    <WelcomeStep
      step={step}
      of={of}
      question={t("welcome.room.question")}
      why={t("welcome.room.why", { place: site.name })}
      next={t("welcome.room.next")}
      saving={save.isPending}
      onSubmit={handleSubmit}
      onBack={onBack}
    >
      <ErrorAlert error={save.error} />
      <TextInput
        label={t("places.locationName")}
        placeholder={t("places.locationNamePlaceholder")}
        withAsterisk
        aria-required
        {...form.getInputProps("name")}
      />
      <SegmentedControl
        aria-label={t("welcome.room.kind")}
        data={[
          { value: "indoor", label: t("places.indoor") },
          { value: "outdoor", label: t("places.outdoor") },
        ]}
        {...form.getInputProps("kind")}
      />
      {values.kind === "indoor" && (
        <Stack gap={6}>
          <Text size="sm" fw={500} id={windowLabel}>
            {t("welcome.room.window")}
          </Text>
          <Chip.Group
            multiple={false}
            value={values.window}
            onChange={(value) => {
              form.setFieldValue("window", value);
            }}
          >
            <Group gap="xs" role="radiogroup" aria-labelledby={windowLabel}>
              <Chip name={windowLabel} value="yes" variant="outline">
                {t("welcome.room.windowYes")}
              </Chip>
              <Chip name={windowLabel} value="no" variant="outline">
                {t("welcome.room.windowNo")}
              </Chip>
            </Group>
          </Chip.Group>
        </Stack>
      )}
      {withWindow && (
        <Select
          label={t("places.direction")}
          description={t("places.directionHelp")}
          withAsterisk
          aria-required
          data={DIRECTIONS.map((direction) => ({
            value: direction,
            label: t(`directions.${direction}`),
          }))}
          {...form.getInputProps("direction")}
        />
      )}
    </WelcomeStep>
  );
}
