import { useTranslation } from "react-i18next";

import type { Milestone } from "../../api/milestones";
import { localDate } from "../garden/dates";

/** "March 2025", for a day from the API. */
function monthOf(isoDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
    localDate(isoDate),
  );
}

/** What a milestone is called, and the line under it, if any: words from the Wisteria and
 * Xerochrysum plans. */
export function useMilestoneWords() {
  const { t, i18n } = useTranslation();
  return (milestone: Milestone): { title: string; line: string | null } => {
    const name = milestone.plant_nickname;
    switch (milestone.kind) {
      case "year":
        return { title: t("milestones.year", { name, count: milestone.years ?? 1 }), line: null };
      case "took":
        return {
          title: t("milestones.took", { name }),
          line:
            milestone.propagation_method && milestone.parent_nickname
              ? t(`milestones.tookFrom.${milestone.propagation_method}`, {
                  parent: milestone.parent_nickname,
                })
              : null,
        };
      case "learned":
        return { title: t("milestones.learned", { name }), line: t("milestones.learnedLine") };
      case "flowered":
        return { title: t("milestones.flowered", { name }), line: null };
      case "flowered_again":
        return {
          title: t("milestones.floweredAgain", { name }),
          line: milestone.first_flowered_on
            ? t("milestones.floweredAgainLine", {
                month: monthOf(milestone.first_flowered_on, i18n.language),
              })
            : null,
        };
      case "harvest":
        return { title: t("milestones.harvest", { name }), line: null };
    }
  };
}
