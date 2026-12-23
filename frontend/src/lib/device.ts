/** What kind of device this is, where the browser's features alone don't say. */

/** An iPhone, iPad or iPod: push notifications and installing work differently there. */
export function isAppleMobile(): boolean {
  // iPads report themselves as Macs, but Macs have no touch screen.
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

/** Whether the app was opened from the Home Screen (installed), not in a browser's tab. */
export function isInstalled(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}
