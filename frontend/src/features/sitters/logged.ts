/** Care the sitter has logged on this page: done or skipped, and whether it can be undone. */
export interface Logged {
  eventId: number;
  skipped: boolean;
  undoUntil: string;
}
