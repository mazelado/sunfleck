import type { FormErrors, UseFormReturnType } from "@mantine/form";

import { ApiError } from "../../api/errors";
import { useErrorMessage } from "../../api/useErrorMessage";

/**
 * Show the server's messages for individual fields (e.g. why a password is too weak, or which
 * field a rule applies to). Messages the app has a translation for are shown translated.
 * Returns the errors it showed, by form field (e.g. for `focusFirstError`).
 */
export function useApplyFieldErrors() {
  const errorMessage = useErrorMessage();
  /**
   * @param fieldNames - API field names that the form calls something else, e.g.
   *   `{ temperature_min_c: "temperature_min" }` when the form shows °F.
   */
  return <T>(
    form: UseFormReturnType<T>,
    error: unknown,
    fieldNames: Record<string, string> = {},
  ): FormErrors => {
    const shown: FormErrors = {};
    if (!(error instanceof ApiError)) {
      return shown;
    }
    for (const [field, messages] of Object.entries(error.fieldErrors)) {
      const isTheMainError = messages.length === 1 && messages[0] === error.message;
      const path = fieldNames[field] ?? field;
      shown[path] = isTheMainError ? errorMessage(error) : messages.join(" ");
      form.setFieldError(path, shown[path]);
    }
    return shown;
  };
}
