import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";

import { ApiError } from "../../api/errors";
import { useSitterPage } from "../../api/sitters";
import { FullPageLoader } from "../../components/FullPageLoader";
import { SitterLinkProblem } from "./SitterLinkProblem";
import { SitterTasks } from "./SitterTasks";
import { useNoReferrer } from "./useNoReferrer";

/**
 * A plant sitter's page, from their link, with no account: the care due today and tomorrow,
 * plant by plant, to mark done or skip. In the sitter's browser's language.
 */
export function SitterPage() {
  const { t } = useTranslation();
  const token = useParams().token ?? "";
  useNoReferrer();
  const page = useSitterPage(token);
  const household = page.data?.household_name;
  useEffect(() => {
    if (household) document.title = `${t("sitter.pageTitle", { household })} · Sunfleck`;
    return () => {
      document.title = "Sunfleck";
    };
  }, [household, t]);

  // The link itself stopped working (ended, say), rather than one reload of the page failing.
  const refused = page.error instanceof ApiError && page.error.code.startsWith("sitter_link_");
  if (page.isError && (refused || !page.data)) return <SitterLinkProblem query={page} />;
  if (!page.data) return <FullPageLoader />;
  // A new day starts afresh.
  return (
    <SitterTasks
      key={page.data.today}
      token={token}
      data={page.data}
      onLinkProblem={() => void page.refetch()}
    />
  );
}
