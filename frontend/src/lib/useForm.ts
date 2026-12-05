import {
  type UseFormInput,
  type UseFormReturnType,
  useForm as useMantineForm,
} from "@mantine/form";
import { useId } from "react";

import { focusFirstError } from "./focusFirstError";

/**
 * Mantine's `useForm`, for every form in the app. When a form can't be sent, focus moves to the
 * first field to fix, so a screen reader reads its error (the forms use `noValidate`, so the
 * browser doesn't do this). Each form gets its own name, so its fields are found in it, not in
 * another form on the same page.
 */
export function useForm<
  // Mantine's own constraint: form values typed as interfaces don't fit Record<string, unknown>.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Values extends Record<string, any>,
  TransformedValues = Values,
>(input: UseFormInput<Values, TransformedValues>): UseFormReturnType<Values, TransformedValues> {
  // Mantine's form names allow only letters, numbers and dashes.
  const name = `form-${useId().replace(/[^0-9a-zA-Z-]/g, "")}`;
  const form = useMantineForm<Values, TransformedValues>({ name, ...input });
  const onSubmit: typeof form.onSubmit = (handleSubmit, handleValidationFailure) =>
    form.onSubmit(handleSubmit, (errors, values, event) => {
      focusFirstError(form, errors);
      handleValidationFailure?.(errors, values, event);
    });
  return { ...form, onSubmit };
}
