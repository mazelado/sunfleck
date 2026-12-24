import { useSites } from "../../api/places";

/**
 * Whether the household is in the southern hemisphere, which shifts the care guide's months.
 * shortcut: with homes in both hemispheres, the guide keeps the northern months (a plant's own
 * page uses its own home); name both when someone needs it.
 */
export function useSouthern(): boolean {
  const sites = useSites().data ?? [];
  return sites.length > 0 && sites.every((site) => site.latitude < 0);
}
