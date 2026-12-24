import type { CareProfileSummary } from "../../api/taxonomy";

/** Lower case, without accents, split into words. */
function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/**
 * The care profiles whose name has every word of `query`, or its beginning: "succ" and
 * "succulents" both find "Succulent".
 */
export function searchProfiles(profiles: CareProfileSummary[], query: string) {
  const wanted = words(query);
  return profiles.filter((profile) => {
    const name = words(profile.name);
    return (
      wanted.length > 0 &&
      wanted.every((word) =>
        name.some((each) => each.startsWith(word) || (each.length > 3 && word.startsWith(each))),
      )
    );
  });
}
