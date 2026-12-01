import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/errors";
import { AuthCard } from "../../components/AuthCard";
import { ErrorAlert } from "../../components/ErrorAlert";
import { formatDate } from "../plants/dates";

interface SitterLinkProblemProps {
  error: Error;
}

/** Why the link doesn't work, in words for someone who's never seen Sunfleck. */
export function SitterLinkProblem({ error }: SitterLinkProblemProps) {
  const { t, i18n } = useTranslation();
  if (!(error instanceof ApiError)) {
    return (
      <AuthCard title={t("sitter.problem.title")}>
        <ErrorAlert error={error} />
      </AuthCard>
    );
  }
  if (error.code === "sitter_link_not_open_yet" && typeof error.details.starts_on === "string") {
    return (
      <AuthCard
        title={t("sitter.problem.notYet", {
          date: formatDate(error.details.starts_on, i18n.language),
        })}
      >
        <Text>{t("sitter.problem.notYetHelp")}</Text>
      </AuthCard>
    );
  }
  if (error.code === "sitter_link_ended") {
    return (
      <AuthCard title={t("sitter.problem.ended")}>
        <Text>{t("sitter.problem.endedHelp")}</Text>
      </AuthCard>
    );
  }
  return (
    <AuthCard title={t("sitter.problem.title")}>
      <Text>{t("sitter.problem.help")}</Text>
    </AuthCard>
  );
}
