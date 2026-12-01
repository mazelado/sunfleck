/**
 * The glossary: the words Sunfleck uses for care, each explained in a few sentences (in the
 * translation files, under `glossary.terms`). The page lists them by their translated name.
 */
export const GLOSSARY_TERMS = [
  "dli",
  "lightLevels",
  "indirectLight",
  "letDry",
  "restingSeason",
  "dormancy",
  "humidity",
  "potVolume",
  "drainage",
  "npk",
  "strength",
  "slowRelease",
  "seasonFactor",
  "estimated",
  "soilMoisture",
  "wateringPoint",
  "calibration",
] as const;

export type GlossaryTerm = (typeof GLOSSARY_TERMS)[number];

interface GlossarySource {
  /** The publisher, a name, so not translated. */
  name: string;
  url: string;
}

const PURDUE: GlossarySource = {
  name: "Purdue Extension",
  url: "https://www.extension.purdue.edu/extmedia/ho/ho-238-w.pdf",
};
const RHS_HOUSEPLANTS: GlossarySource = {
  name: "RHS",
  url: "https://www.rhs.org.uk/plants/types/houseplants/growing-guide",
};
const ILLINOIS_INDOORS: GlossarySource = {
  name: "University of Illinois Extension",
  url: "https://extension.illinois.edu/blogs/good-growing/2022-09-09-tips-moving-houseplants-indoors-and-overwinter-care",
};
const MINNESOTA_SENSORS: GlossarySource = {
  name: "University of Minnesota Extension",
  url: "https://extension.umn.edu/irrigation/soil-moisture-sensors-irrigation-scheduling",
};

/**
 * Where each entry was checked. `null` for the ones that describe how Sunfleck works, which
 * its user guide explains, or a label's own words (strength).
 */
export const GLOSSARY_SOURCES: Record<GlossaryTerm, GlossarySource | null> = {
  dli: PURDUE,
  lightLevels: PURDUE,
  indirectLight: RHS_HOUSEPLANTS,
  letDry: ILLINOIS_INDOORS,
  restingSeason: ILLINOIS_INDOORS,
  dormancy: {
    name: "University of Missouri Extension",
    url: "https://extension.missouri.edu/news/shamrock-plants-rockin-by-day-dozin-at-night",
  },
  humidity: ILLINOIS_INDOORS,
  potVolume: {
    name: "University of Illinois Extension",
    url: "https://extension.illinois.edu/container-gardens/container-size",
  },
  drainage: {
    name: "University of Illinois Extension",
    url: "https://extension.illinois.edu/container-gardens/watering",
  },
  npk: { name: "RHS", url: "https://www.rhs.org.uk/garden-jobs/fertilisers" },
  strength: null,
  slowRelease: {
    name: "University of Illinois Extension",
    url: "https://extension.illinois.edu/container-gardens/fertilizing",
  },
  seasonFactor: null,
  estimated: null,
  soilMoisture: MINNESOTA_SENSORS,
  wateringPoint: null,
  calibration: MINNESOTA_SENSORS,
};

/** The glossary page's address for a term, which opens at its entry. */
export function glossaryPath(term: GlossaryTerm): string {
  return `/guide/glossary#${term}`;
}

/** Whether a word names a glossary term (as the tags in translated text do). */
export function isGlossaryTerm(word: string): word is GlossaryTerm {
  return (GLOSSARY_TERMS as readonly string[]).includes(word);
}
