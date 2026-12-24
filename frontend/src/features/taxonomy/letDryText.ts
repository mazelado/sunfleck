import type { TFunction } from "i18next";

import type { CareProfile } from "../../api/taxonomy";

/** How dry it should get before watering, with the glossary's tags (TermText). */
export function letDryText(profile: CareProfile, t: TFunction): string {
  // Air plants have no soil to check.
  return profile.key === "air_plant"
    ? t("guide.letDryAirPlant")
    : t(`guide.letDry.${profile.watering.let_dry}`);
}
