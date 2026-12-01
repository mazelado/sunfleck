import { useState } from "react";

/**
 * The steps of depth on a care card, after what to do (step 1, the row itself): 2 why, 3 the
 * numbers, 4 your measurements. Each opens on its own; closing one closes the steps after it.
 */
type CareStep = 2 | 3 | 4;

export interface CareSteps {
  isOpen: (step: CareStep) => boolean;
  toggle: (step: CareStep) => void;
}

export function useCareSteps(): CareSteps {
  const [open, setOpen] = useState<CareStep[]>([]);
  return {
    isOpen: (step) => open.includes(step),
    toggle: (step) => {
      setOpen((current) =>
        current.includes(step) ? current.filter((each) => each < step) : [...current, step].sort(),
      );
    },
  };
}
