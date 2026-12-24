import type { PlantSummary } from "../../api/plants";

/** Plants grouped by where they are now: those without a location first. As a
 * list to choose from, such as a Select's data. */
export function groupByLocation(plants: PlantSummary[], noLocation: string) {
  const groups = new Map<string, { value: string; label: string }[]>();
  const sorted = [...plants].sort((a, b) => {
    if (!a.location !== !b.location) return a.location ? 1 : -1;
    const where = (plant: PlantSummary) =>
      plant.location ? `${plant.location.site_name} · ${plant.location.name}` : "";
    return where(a).localeCompare(where(b)) || a.nickname.localeCompare(b.nickname);
  });
  for (const plant of sorted) {
    const group = plant.location
      ? `${plant.location.site_name} · ${plant.location.name}`
      : noLocation;
    const items = groups.get(group) ?? [];
    items.push({ value: String(plant.id), label: plant.nickname });
    groups.set(group, items);
  }
  return [...groups].map(([group, items]) => ({ group, items }));
}
