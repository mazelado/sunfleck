import { useTranslation } from "react-i18next";

import type { Milestone } from "../../api/milestones";

/** What a milestone is called, and the line under it, if any: words from the Wisteria plan. */
export function useMilestoneWords() {
  const { t } = useTranslation();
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
    }
  };
}
