import { useTranslation } from "react-i18next";

import type { Location } from "../../api/places";
import { useRoomSensors } from "../../api/sensors";
import { useCanEdit } from "../../lib/useCanEdit";
import { AIR_KINDS } from "./sensorKinds";
import { SensorsCard } from "./SensorsCard";

/** An indoor room's air temperature and humidity sensors, used for every plant in it. */
export function RoomSensorsCard({ location }: { location: Location }) {
  const { t } = useTranslation();
  const canEdit = useCanEdit();
  const { data } = useRoomSensors(location.id, location.kind === "indoor");
  return (
    <SensorsCard
      owner={{ place: "locations", id: location.id, name: location.name }}
      data={data}
      kinds={AIR_KINDS}
      canEdit={canEdit}
      help={t("sensors.roomHelp", { room: location.name })}
    />
  );
}
