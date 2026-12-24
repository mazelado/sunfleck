import type { TFunction } from "i18next";

import type { Direction } from "../../api/places";
import { sentenceCase } from "../../lib/text";

const DIRECTIONS: Direction[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

/** The ways a window can face, for a `Select`. */
export function directionOptions(t: TFunction): { value: string; label: string }[] {
  return DIRECTIONS.map((direction) => ({
    value: direction,
    label: sentenceCase(t(`directions.${direction}`)),
  }));
}

/** A room's window in a form that asks for it: "" is no window, null not answered. */
export type WindowAnswer = Direction | "" | null;

/** As `directionOptions`, with "No window" first. */
export function windowOptions(t: TFunction): { value: string; label: string }[] {
  return [{ value: "", label: t("rooms.noWindow") }, ...directionOptions(t)];
}
