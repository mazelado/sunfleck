import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap } from "./client";
import type { components } from "./schema";

export type PlantSensor = components["schemas"]["PlantSensorOut"];
export type RoomSensor = components["schemas"]["LocationSensorOut"];
/** A plant's sensor, or a room's, which has no calibration or measured light. */
export type Sensor = Pick<PlantSensor, keyof RoomSensor> &
  Partial<Pick<PlantSensor, "calibration" | "daily_light">>;
export type SensorCalibration = components["schemas"]["CalibrationOut"];
export type SensorChoice = components["schemas"]["SensorChoiceOut"];
export type SensorDay = components["schemas"]["SensorDayOut"];
export type SensorInput = components["schemas"]["SensorIn"];

// A plant's sensors live under its query key, so refreshing the plant refreshes them too.
const sensorsKey = (plantId: number) => ["plants", plantId, "sensors"] as const;

/** Whose sensors: a plant's, or a room's, for every plant in it. */
export interface SensorOwner {
  place: "plants" | "locations";
  id: number;
  name: string;
}

const ownerKey = ({ place, id }: Pick<SensorOwner, "place" | "id">) =>
  place === "plants" ? sensorsKey(id) : (["locations", id, "sensors"] as const);

/** Refreshes what a change of sensor changes: for a room, its plants' pages and dates too. */
function useInvalidateSensors(owner: SensorOwner) {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ownerKey(owner) });
    if (owner.place === "locations") {
      await queryClient.invalidateQueries({ queryKey: ["plants"] });
    }
  };
}

/** The plant's chosen sensors, their latest readings, and whether a sensor plugin is on. */
export function usePlantSensors(plantId: number, enabled = true) {
  return useQuery({
    queryKey: sensorsKey(plantId),
    enabled,
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/plants/{plant_id}/sensors", {
          params: { path: { plant_id: plantId } },
        }),
      ),
  });
}

/** An indoor room's chosen sensors, and whether a sensor plugin is on. */
export function useRoomSensors(locationId: number, enabled: boolean) {
  return useQuery({
    queryKey: ownerKey({ place: "locations", id: locationId }),
    enabled,
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/locations/{location_id}/sensors", {
          params: { path: { location_id: locationId } },
        }),
      ),
  });
}

/** A summary of each of the sensor's last 30 days that had readings, the newest first. */
export function useSensorDays(owner: SensorOwner, kind: string) {
  const query = { limit: 30 };
  return useQuery({
    queryKey: [...ownerKey(owner), kind, "days"],
    queryFn: async () =>
      unwrap(
        owner.place === "plants"
          ? await api.GET("/api/v1/plants/{plant_id}/sensors/{kind}/days", {
              params: { path: { plant_id: owner.id, kind }, query },
            })
          : await api.GET("/api/v1/locations/{location_id}/sensors/{kind}/days", {
              params: { path: { location_id: owner.id, kind }, query },
            }),
      ).items,
  });
}

/**
 * The sensors of this kind the plugins can read (Gardeners and Admins). The plugins are asked
 * each time, which is slow: only ask while someone is choosing.
 */
export function useSensorChoices(kind: string | null) {
  return useQuery({
    queryKey: ["sensors", "choices", kind],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/sensors/choices", {
          params: { query: { kind: kind ?? undefined } },
        }),
      ).items,
    enabled: kind !== null,
    // Never shown from the cache: the choices may have changed since.
    gcTime: 0,
  });
}

/** Choose the plant's or room's sensor of a kind. Another sensor than it has starts afresh. */
export function useChooseSensor(owner: SensorOwner) {
  const invalidate = useInvalidateSensors(owner);
  return useMutation({
    mutationFn: async ({ kind, body }: { kind: string; body: SensorInput }): Promise<Sensor> =>
      owner.place === "plants"
        ? unwrap(
            await api.PUT("/api/v1/plants/{plant_id}/sensors/{kind}", {
              params: { path: { plant_id: owner.id, kind } },
              body,
            }),
          )
        : unwrap(
            await api.PUT("/api/v1/locations/{location_id}/sensors/{kind}", {
              params: { path: { location_id: owner.id, kind } },
              body,
            }),
          ),
    onSuccess: invalidate,
  });
}

/** Stop reading the plant's or room's sensor of a kind, and forget its readings. */
export function useRemoveSensor(owner: SensorOwner) {
  const invalidate = useInvalidateSensors(owner);
  return useMutation({
    mutationFn: async (kind: string) => {
      unwrap(
        owner.place === "plants"
          ? await api.DELETE("/api/v1/plants/{plant_id}/sensors/{kind}", {
              params: { path: { plant_id: owner.id, kind } },
            })
          : await api.DELETE("/api/v1/locations/{location_id}/sensors/{kind}", {
              params: { path: { location_id: owner.id, kind } },
            }),
      );
    },
    onSuccess: invalidate,
  });
}

/**
 * Start learning a soil sensor's watering point again (e.g. after repotting): only answers
 * given from now on count.
 */
export function useRecalibrateSensor(plantId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (kind: string) =>
      unwrap(
        await api.POST("/api/v1/plants/{plant_id}/sensors/{kind}/recalibrate", {
          params: { path: { plant_id: plantId, kind } },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sensorsKey(plantId) }),
  });
}
