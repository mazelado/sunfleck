import { Button, Group } from "@mantine/core";
import { type ReactNode, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { ApiError } from "../api/errors";
import { ErrorAlert } from "./ErrorAlert";

interface FormActionsProps {
  /** Whether saving is under way. */
  saving: boolean;
  /** Why saving failed: said just above Save, which is where people are looking. */
  error?: unknown;
  /** Where Cancel goes; no Cancel without it. */
  cancelTo?: string;
  /** At the end of the form, above the bar and not kept in view, e.g. a Delete button. */
  extra?: ReactNode;
  saveLabel?: string;
}

/**
 * A form's Save (and Cancel), kept in view at the bottom of the screen while the form is (above
 * the tab bar on phones), so nobody thinks they're done halfway down a long form. While an
 * iPhone's keyboard is open, it stays at the end of the form instead (see useOnScreenKeyboard).
 * Delete isn't in the bar: it would be right under Save all the time, and take a second row.
 * It belongs in a card's form, as its last child: it spans the card's width and rounds its
 * bottom corners.
 */
export function FormActions({ saving, error, cancelTo, extra, saveLabel }: FormActionsProps) {
  const { t } = useTranslation();
  const problem = useRef<HTMLDivElement>(null);
  // Save may be pressed anywhere in a long form: go to what's wrong, unless a field has it (then
  // that field gets the focus).
  useEffect(() => {
    if (!error || (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0)) return;
    problem.current?.focus();
  }, [error]);
  return (
    <>
      {extra && <Group>{extra}</Group>}
      {Boolean(error) && (
        <div ref={problem} tabIndex={-1} className="sunfleck-form-problem">
          <ErrorAlert error={error} />
        </div>
      )}
      <Group gap="sm" className="sunfleck-form-actions">
        <Button type="submit" loading={saving}>
          {saveLabel ?? t("common.save")}
        </Button>
        {cancelTo && (
          <Button component={Link} to={cancelTo} variant="default">
            {t("common.cancel")}
          </Button>
        )}
      </Group>
    </>
  );
}
