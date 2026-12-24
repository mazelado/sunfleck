import type { BedType, Exposure, Humidity } from "../../api/places";
import type { WindowAnswer } from "./directions";

/** The location form's values, in the person's units. */
export interface LocationFormValues {
  name: string;
  kind: "indoor" | "outdoor";
  temperature_min: number | "";
  temperature_max: number | "";
  humidity: Humidity | null;
  exposure: Exposure | null;
  bed_type: BedType | null;
  /** A new room's window: once it's there, its page has them all. */
  window: WindowAnswer;
  bed_width: number | "";
  bed_length: number | "";
}
