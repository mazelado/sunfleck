import { Anchor } from "@mantine/core";
import { useTranslation } from "react-i18next";

/**
 * "Why?": shows or hides what a schedule's interval took into account. With a `label`, the
 * same kind of link for more depth on a schedule, such as its history.
 */
export function WhyToggle({
  shown,
  onToggle,
  label,
  about,
}: {
  shown: boolean;
  onToggle: (shown: boolean) => void;
  label?: string;
  /** What it's for, for screen readers: a page can have several "Why?"s. */
  about?: string;
}) {
  const { t } = useTranslation();
  const text = label ?? t("schedules.why");
  return (
    <Anchor
      component="button"
      type="button"
      size="sm"
      className="sunfleck-text-button"
      aria-label={about && `${text} ${about}`}
      aria-expanded={shown}
      style={{ whiteSpace: "nowrap" }}
      onClick={() => {
        onToggle(!shown);
      }}
    >
      {text}
    </Anchor>
  );
}
