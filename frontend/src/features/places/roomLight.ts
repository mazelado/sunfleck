import type { TFunction } from "i18next";

import type { LightSource, Location } from "../../api/places";
import { sentenceCase } from "../../lib/text";

/** What a window or grow light is called when it has no name: "South window", "Grow light". */
function unnamed(light: Pick<LightSource, "kind" | "direction">, t: TFunction): string {
  if (light.kind !== "window") {
    return t("places.growLight");
  }
  return light.direction
    ? sentenceCase(t("spots.window", { direction: t(`directions.${light.direction}`) }))
    : t("places.window");
}

/** A window or grow light by its name, or by what it is, so two windows can be told apart. */
export function lightName(
  light: Pick<LightSource, "kind" | "direction" | "name">,
  t: TFunction,
): string {
  return light.name || unnamed(light, t);
}

/** The lights in use in a room, in a few words: windows by the way they face, whatever they're
 * called, as that decides their light. */
export function roomLights(location: Location, t: TFunction): string[] {
  const used = location.light_sources.filter((light) => light.enabled);
  return [
    ...new Set(
      used.map((light) => (light.kind === "window" ? unnamed(light, t) : lightName(light, t))),
    ),
  ];
}

/** What Sunfleck needs to be told before it can estimate the light here; null when it can. */
export function missingForLight(location: Location, t: TFunction): string | null {
  if (location.light_estimate) {
    return null;
  }
  if (location.kind === "outdoor") {
    return t("places.sunNotSet");
  }
  if (location.light_sources.length === 0) {
    return t("places.noLightAdded");
  }
  return location.light_sources.some((light) => light.enabled)
    ? t("places.noLightEstimate")
    : t("places.lightNotInUse");
}
