import type { Plant } from "../../api/plants";
import { usePlantSensors } from "../../api/sensors";
import { KNOWN_KINDS } from "./sensorKinds";
import { SensorRow } from "./SensorRow";
import { SensorsCard } from "./SensorsCard";

/**
 * A plant's own sensors, then its room's where the plant uses them: it has none of that kind,
 * or not enough readings from its own yet.
 */
export function PlantSensorsCard({ plant, canEdit }: { plant: Plant; canEdit: boolean }) {
  const { data } = usePlantSensors(plant.id);
  const measured = new Set(
    data?.items.filter((each) => each.weekly_air?.value != null).map((each) => each.kind),
  );
  const shared = data?.room.filter((each) => !measured.has(each.kind)) ?? [];
  const room = plant.location;
  return (
    <SensorsCard
      owner={{ place: "plants", id: plant.id, name: plant.nickname }}
      data={data}
      kinds={KNOWN_KINDS}
      canEdit={canEdit}
    >
      {room && shared.length > 0
        ? shared.map((sensor) => (
            <SensorRow
              key={`room-${sensor.kind}`}
              owner={{ place: "locations", id: room.id, name: room.name }}
              sensor={sensor}
              roomPath={`/places/${String(room.site_id)}/locations/${String(room.id)}`}
              canEdit={false}
              canChoose={false}
            />
          ))
        : null}
    </SensorsCard>
  );
}
