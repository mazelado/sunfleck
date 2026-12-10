import type { TFunction } from "i18next";

import type { Finding } from "../../api/findings";
import { formatDate } from "../plants/dates";

type Tried = NonNullable<Finding["tried"]>;
type Answers = NonNullable<Tried["since"]>;

/** The findings whose suggestion can be tried or put aside; the rest come with their own offer. */
export const TRIABLE = new Set<string>([
  "at_limit",
  "early_still_wet",
  "drying_out",
  "low_light",
  "high_light",
  "not_fed",
  "fed_often",
]);

/** "2 just right, 1 too dry", leaving out what wasn't answered; "none yet" for no answers. */
function answersText(answers: Answers, t: TFunction): string {
  const parts = [
    answers.just_right > 0 && t("findings.tried.justRight", { count: answers.just_right }),
    answers.too_dry > 0 && t("findings.tried.tooDry", { count: answers.too_dry }),
    answers.still_wet > 0 && t("findings.tried.stillWet", { count: answers.still_wet }),
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(", ") : t("findings.tried.noAnswers");
}

/** When it was tried (or repotted), with the note, and the soil answers before and since. */
export function triedLines(tried: Tried, t: TFunction, locale: string): string[] {
  const date = formatDate(tried.on, locale);
  const when = tried.repotted
    ? t("findings.tried.repotted", { date })
    : tried.note
      ? t("findings.tried.onWithNote", { date, note: tried.note })
      : t("findings.tried.on", { date });
  if (!tried.since || !tried.before) return [when];
  return [
    when,
    t("findings.tried.answers", {
      since: answersText(tried.since, t),
      before: answersText(tried.before, t),
    }),
  ];
}
