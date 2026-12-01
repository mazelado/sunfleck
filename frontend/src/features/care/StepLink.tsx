import { Anchor } from "@mantine/core";

interface StepLinkProps {
  /** What the next step adds, e.g. "The numbers: how the days are worked out". */
  label: string;
  open: boolean;
  onToggle: () => void;
  /** Indented to line up with the step above it. */
  indent?: boolean;
}

/** The link at the end of a step of depth that opens the next. A sentence, so it wraps. */
export function StepLink({ label, open, onToggle, indent = false }: StepLinkProps) {
  return (
    <Anchor
      component="button"
      type="button"
      size="sm"
      ta="left"
      pl={indent ? 34 : 0}
      aria-expanded={open}
      onClick={onToggle}
    >
      {label}
    </Anchor>
  );
}
