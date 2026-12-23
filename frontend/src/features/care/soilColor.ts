import type { Feedback } from "../../api/care";

/** How the soil was, in one colour each wherever it's shown: Mantine colour names. */
export const SOIL_COLOR: Record<Feedback, string> = {
  too_dry: "yellow",
  just_right: "leaf",
  still_wet: "blue",
};
