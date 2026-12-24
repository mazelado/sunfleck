import { expect, it } from "vitest";

import { PROFILE_GROUPS } from "./profileLook";

const names = (files: Record<string, unknown>) =>
  Object.keys(files).map((path) => path.replace(/^.*\/(.*)\.\w+$/, "$1"));

it("gives every care profile in the dataset a group and a drawing that exists", () => {
  const profiles = names(import.meta.glob("../../../../data/care/archetypes/*.yaml"));
  const drawings = names(import.meta.glob("./drawings/*.svg"));
  const looks = Object.values(PROFILE_GROUPS).flatMap((group) => Object.entries(group));

  expect(profiles.length).toBeGreaterThan(30);
  expect(looks.map(([key]) => key).sort()).toEqual(profiles.sort());
  expect(new Set(looks.map(([, drawing]) => drawing as string))).toEqual(new Set(drawings));
});
