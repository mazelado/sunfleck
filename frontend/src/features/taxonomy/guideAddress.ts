let address = "/guide";

/** Keeps the guide's address, with its search and filter, for its pages' way back. */
export function rememberGuide(search: string): void {
  address = `/guide${search}`;
}

/** The guide as it was last seen, so the way back from its pages returns to the same results. */
export function guideAddress(): string {
  return address;
}
