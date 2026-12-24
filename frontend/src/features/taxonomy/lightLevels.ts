export type LightLevel = "low" | "medium" | "bright" | "someSun" | "fullSun";

/** The daily light (DLI, mol/m²/day) where each level starts, and the scale's end. */
const STARTS = [0, 5, 9, 15, 25, 50] as const;
const LEVELS: LightLevel[] = ["low", "medium", "bright", "someSun", "fullSun"];

/** A plain-words light level for an ideal daily light integral (mol/m²/day). */
export function lightLevel(idealDli: number): LightLevel {
  return LEVELS.findLast((_, index) => idealDli >= (STARTS[index] ?? 0)) ?? "low";
}

/**
 * Where a DLI is on the scale from shade to full sun, in %. Every level is equally wide, as in
 * plain numbers the houseplants would all be squeezed together at the dim end.
 */
export function lightPosition(dli: number): number {
  const level = LEVELS.indexOf(lightLevel(dli));
  const [start = 0, end = 50] = STARTS.slice(level);
  return Math.min(100, ((level + (dli - start) / (end - start)) / LEVELS.length) * 100);
}
