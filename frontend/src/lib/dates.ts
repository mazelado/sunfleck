/** An ISO date ("2027-02-18") as a local date, not midnight UTC: otherwise, west of UTC, it
 * would show the day before. */
export function localDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}

/** Today in the browser's time zone, as an ISO date ("2027-02-18"), for date inputs. */
export function todayIso(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
