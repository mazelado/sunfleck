import { expect, it } from "vitest";

import type { CareProfileSummary } from "../../api/taxonomy";
import { searchProfiles } from "./searchProfiles";

const profiles = ["Succulent", "Mediterranean herbs and shrubs", "Leafy herb", "Orquídea"].map(
  (name): CareProfileSummary => ({
    key: name,
    name,
    description: "Water it.",
    setting: "indoor",
    genus_count: 1,
    example_names: [],
  }),
);

it.each([
  ["succ", ["Succulent"]],
  ["Succulents", ["Succulent"]],
  ["herb", ["Mediterranean herbs and shrubs", "Leafy herb"]],
  ["herbs", ["Mediterranean herbs and shrubs", "Leafy herb"]],
  ["leafy herbs", ["Leafy herb"]],
  ["orquidea", ["Orquídea"]],
  ["water", []],
  ["android", []],
  ["--", []],
])("finds care profiles for %s", (query, names) => {
  expect(searchProfiles(profiles, query).map((profile) => profile.name)).toEqual(names);
});
