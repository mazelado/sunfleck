import { Button } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { type ComponentPropsWithRef } from "react";
import { useTranslation } from "react-i18next";

/** The "Later" button, the same before and after its menu is built. */
export function LaterButton({
  label,
  ...others
}: { label: string } & ComponentPropsWithRef<"button">) {
  const { t } = useTranslation();
  return (
    <Button
      size="sm"
      radius="xl"
      variant="default"
      rightSection={<IconChevronDown size={14} />}
      aria-label={label}
      {...others}
    >
      {t("today.later")}
    </Button>
  );
}
