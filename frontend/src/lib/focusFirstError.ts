import type { FormErrors, UseFormReturnType } from "@mantine/form";

/**
 * Move focus to the first field (in page order) that has an error. A screen reader then reads
 * the field with its error; without this, focus stays on the submit button and nothing is said.
 * It waits a moment so the field is marked invalid, and its error is linked, before it's read.
 */
export function focusFirstError<Values, TransformedValues>(
  form: UseFormReturnType<Values, TransformedValues>,
  errors: FormErrors,
): void {
  window.setTimeout(() => {
    const fields = Object.keys(errors)
      .filter((path) => Boolean(errors[path]))
      .map((path) => form.getInputNode(path))
      .filter((node): node is HTMLElement => node instanceof HTMLElement);
    fields.sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
    fields[0]?.focus();
  });
}
