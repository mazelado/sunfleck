import type { MouseEvent } from "react";
import { describe, expect, it } from "vitest";

import { isSecondTap } from "./isSecondTap";

function tap(timeStamp: number, clientX: number, clientY: number, detail = 1): boolean {
  return isSecondTap({ timeStamp, clientX, clientY, detail } as MouseEvent);
}

describe("a second tap", () => {
  it("is one in the same place, soon after", () => {
    expect(tap(1000, 200, 500)).toBe(false);
    expect(tap(1400, 205, 510)).toBe(true);
  });

  it("isn't one on another row, or later", () => {
    expect(tap(3000, 200, 500)).toBe(false);
    expect(tap(3300, 200, 590)).toBe(false);
    expect(tap(4100, 200, 590)).toBe(false);
  });

  it("isn't one from the keyboard", () => {
    expect(tap(5000, 0, 0, 0)).toBe(false);
    expect(tap(5100, 0, 0, 0)).toBe(false);
  });
});
