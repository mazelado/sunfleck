import { PasswordInput, type PasswordInputProps } from "@mantine/core";
import { useTranslation } from "react-i18next";

/**
 * Mantine's PasswordInput, with its show/hide button labeled in the person's language, and
 * marked invalid for screen readers when it shows an error (PasswordInput only styles it).
 */
export function PasswordField(props: PasswordInputProps) {
  const { t } = useTranslation();
  return (
    <PasswordInput
      visibilityToggleButtonProps={{ "aria-label": t("common.togglePasswordVisibility") }}
      aria-invalid={props.error ? true : undefined}
      {...props}
    />
  );
}
