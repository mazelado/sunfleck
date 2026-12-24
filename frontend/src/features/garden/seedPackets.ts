import type { Seed } from "../../api/garden";

/** Past the last year to sow them in, as printed on the packet. */
export function isExpired(seed: Seed): boolean {
  return seed.sow_by !== null && seed.sow_by < new Date().getFullYear();
}

/** "Tomato 'Roma'": tells two packets of one crop apart. */
export function seedName(seed: Seed): string {
  return seed.variety ? `${seed.name} '${seed.variety}'` : seed.name;
}
