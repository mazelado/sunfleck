import type { CareEventInput } from "../../api/care";
import type { ContainerMaterial, Plant, SoilType } from "../../api/plants";
import { cmToDisplay, displayToCm, type UnitSystem } from "../../lib/units";

/** A repot's new pot, as entered, and whether the soil sensor starts learning again. */
export interface RepotValue {
  diameter: number | "";
  height: number | "";
  material: ContainerMaterial | null;
  soil: SoilType | null;
  relearn: boolean;
}

export const EMPTY_REPOT: RepotValue = {
  diameter: "",
  height: "",
  material: null,
  soil: null,
  relearn: true,
};

/** The plant's pot now, to change into the new one. */
export function repotStart(plant: Plant, units: UnitSystem): RepotValue {
  return {
    diameter:
      plant.container_diameter_cm === null ? "" : cmToDisplay(plant.container_diameter_cm, units),
    height: plant.container_height_cm === null ? "" : cmToDisplay(plant.container_height_cm, units),
    material: plant.container_material,
    soil: plant.soil_type,
    relearn: true,
  };
}

/** The new pot, as the API takes it. */
export function potBody(value: RepotValue, units: UnitSystem): NonNullable<CareEventInput["pot"]> {
  return {
    container_diameter_cm: value.diameter === "" ? null : displayToCm(value.diameter, units),
    container_height_cm: value.height === "" ? null : displayToCm(value.height, units),
    container_material: value.material,
    soil_type: value.soil,
  };
}
