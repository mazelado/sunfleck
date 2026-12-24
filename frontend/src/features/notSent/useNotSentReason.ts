import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/errors";
import type { KeptCare } from "../../api/keptCare";
import { useErrorMessage } from "../../api/useErrorMessage";

const NOT_ALLOWED = new Set(["permission_denied", "no_household"]);

/** Why Sunfleck refused care, in words: from its error code, or its own message. */
export function useNotSentReason() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  return ({ care, notSent }: KeptCare): string => {
    const code = notSent?.code ?? "";
    if (code === "plant_not_found") {
      const [plant] = care.plantNames;
      if (care.plantNames.length > 1) return t("notSent.someDeleted");
      return plant ? t("notSent.deleted", { plant }) : t("notSent.deletedUnnamed");
    }
    if (NOT_ALLOWED.has(code)) return t("notSent.notAllowed");
    return t("notSent.refused", {
      message: errorMessage(new ApiError(0, code, notSent?.message ?? "")),
    });
  };
}
