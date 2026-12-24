import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useCareTypeName } from "../care/useCareTypeName";
import { LaterButton } from "./LaterButton";
import { type LaterMenuProps, LaterOptions } from "./LaterOptions";

/**
 * "Later" on a row of Today. The menu is built on the first tap, not with the row: a long Today
 * then opens quickly, as most rows' menus are never opened.
 */
export function LaterMenu(props: LaterMenuProps) {
  const { t } = useTranslation();
  const { name } = useCareTypeName();
  const [built, setBuilt] = useState(false);
  if (built) return <LaterOptions {...props} />;
  const { task, buttonRef } = props;
  return (
    <LaterButton
      ref={buttonRef}
      label={t("today.more", { care: name(task.care_type), plant: task.plant.nickname })}
      aria-haspopup="menu"
      aria-expanded={false}
      onClick={() => {
        setBuilt(true);
      }}
    />
  );
}
