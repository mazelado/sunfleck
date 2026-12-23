import { afterEach, describe, expect, it, vi } from "vitest";

import { deviceLabel, pushSupport } from "./push";

const SAFARI = "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const MAC = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${SAFARI}`;
const IPHONE = `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ${SAFARI}`;

/** A browser in a tab, without push (jsdom has none). */
function device(userAgent: string, maxTouchPoints: number) {
  vi.stubGlobal("navigator", { userAgent, maxTouchPoints });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("push on Apple devices", () => {
  it("asks to install the app first on an iPad, which reports itself as a Mac", () => {
    device(MAC, 5);

    expect(pushSupport()).toBe("needs_install");
    expect(deviceLabel()).toBe("Safari · iPad");
  });

  it("asks to install the app first on an iPhone", () => {
    device(IPHONE, 5);

    expect(pushSupport()).toBe("needs_install");
    expect(deviceLabel()).toBe("Safari · iPhone");
  });

  it("says it isn't supported in a Mac's browser without it", () => {
    device(MAC, 0);

    expect(pushSupport()).toBe("unsupported");
    expect(deviceLabel()).toBe("Safari · Mac");
  });
});
