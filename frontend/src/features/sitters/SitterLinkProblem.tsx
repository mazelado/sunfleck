import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/errors";
import { AuthCard } from "../../components/AuthCard";
import { LoadError } from "../../components/LoadError";
import { formatDate } from "../plants/dates";

interface SitterLinkProblemProps {
  query: { error: unknown; isFetching: boolean; refetch: () => Promise<unknown> };
}

/** Why the link doesn't work, in words for someone who's never seen Sunfleck. */
export function SitterLinkProblem({ query }: SitterLinkProblemProps) {
  const { t, i18n } = useTranslation();
  const { error } = query;
  // The link may be fine: Sunfleck couldn't be reached, or something went wrong there.
  if (!(error instanceof ApiError) || !error.code.startsWith("sitter_link_")) {
    return (
      <AuthCard title={t("sitter.problem.notLoaded")}>
        <LoadError query={query} />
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
