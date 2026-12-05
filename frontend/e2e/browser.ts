// Playwright reads its configs in Node; the e2e project leaves out Node's types.
declare const process: { env: Record<string, string | undefined> };

const chromium = process.env.PLAYWRIGHT_CHROMIUM;

/**
 * Which Chromium Playwright starts: normally the one it downloads itself (`npx playwright
 * install chromium`). Set PLAYWRIGHT_CHROMIUM to the path of an installed Chromium to use that
 * one instead, where Playwright can't download its own, e.g. a cloud development container
 * with a Chromium that's older than this project's Playwright (docs/development.md).
 */
export const launchOptions = chromium ? { executablePath: chromium } : {};
