import type { TFunction } from "i18next";

// The symptoms and causes the app has words for (from the Uvularia content review). A key the
// dataset adds before the app has words for it is shown as it is, rather than breaking the page.
const SYMPTOMS = [
  "yellow_lower_leaves",
  "brown_tips",
  "wilting",
  "leggy",
  "leaf_drop",
  "soft_stem",
  "scorched",
  "sticky",
  "white_fluff",
  "webs",
  "small_flies",
  "not_growing",
] as const;
const CAUSES = [
  "too_much_water",
  "settling_in",
  "too_little_light",
  "too_little_water",
  "needs_feeding",
  "old_leaves",
  "dry_air",
  "too_much_fertilizer",
  "root_bound",
  "cold",
  "heat",
  "rot",
  "too_much_sun",
  "sap_suckers",
  "mealybugs",
  "powdery_mildew",
  "spider_mites",
  "fungus_gnats",
  "resting",
] as const;
// Symptoms with a note of their own, shown under the symptom.
const NOTES = ["brown_tips", "wilting", "leggy", "soft_stem"] as const;

function isOneOf<T extends string>(list: readonly T[], key: string): key is T {
  return (list as readonly string[]).includes(key);
}

export function symptomName(key: string, t: TFunction): string {
  return isOneOf(SYMPTOMS, key) ? t(`symptomGuide.symptoms.${key}`) : key;
}

export function symptomNote(key: string, t: TFunction): string | null {
  return isOneOf(NOTES, key) ? t(`symptomGuide.notes.${key}`) : null;
}

export function causeTitle(key: string, t: TFunction): string {
  return isOneOf(CAUSES, key) ? t(`symptomGuide.causes.${key}.title`) : key;
}

export function causeTodo(key: string, t: TFunction, plant: string): string | null {
  return isOneOf(CAUSES, key) ? t(`symptomGuide.causes.${key}.todo`, { plant }) : null;
}
