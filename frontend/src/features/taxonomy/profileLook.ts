/**
 * The care guide's groups, in its order, with each one's care profiles (by key) and their
 * drawings (drawings/<name>.svg). A test checks that no profile in the dataset is left out.
 */
export const PROFILE_GROUPS = {
  leafy: {
    tropical_aroid: "monstera",
    easy_foliage: "spider-plant",
    low_light_tough: "snake-plant",
    humid_tropical_foliage: "calathea",
    tropical_fern: "fern",
    semi_succulent_epiphyte: "hoya",
  },
  succulents: {
    succulent: "succulent",
    desert_cactus: "cactus",
    forest_cactus: "christmas-cactus",
  },
  trees: {
    indoor_tree: "tree",
    indoor_palm: "palm",
    dracaena: "dragon-tree",
    citrus: "citrus",
  },
  flowering: {
    epiphytic_orchid: "orchid",
    begonia_gesneriad: "african-violet",
    bromeliad: "bromeliad",
    air_plant: "air-plant",
    bog_carnivore: "pitcher-plant",
    tropical_pitcher_plant: "pitcher-plant",
  },
  edible: {
    fruiting_vegetable: "tomato",
    leafy_vegetable: "lettuce",
    root_vegetable: "carrot",
    leafy_herb: "basil",
    mediterranean_herb: "lavender",
    rosemary: "rosemary",
  },
  garden: {
    bedding_annual: "marigold",
    shade_bedding: "marigold",
    sun_perennial: "coneflower",
    shade_perennial: "hosta",
    spring_bulb: "tulip",
    temperate_shrub: "hydrangea",
  },
} as const;

export type ProfileGroup = keyof typeof PROFILE_GROUPS;

const LOOKS = Object.entries(PROFILE_GROUPS).flatMap(([group, profiles]) =>
  Object.entries(profiles).map(
    ([key, drawing]) => [key, { group: group as ProfileGroup, drawing: drawing }] as const,
  ),
);
const BY_KEY = new Map(LOOKS);

/** A profile's group and drawing. One this version doesn't know is with the leafy plants. */
export function profileLook(key: string): { group: ProfileGroup; drawing: string } {
  return BY_KEY.get(key) ?? { group: "leafy", drawing: "monstera" };
}
