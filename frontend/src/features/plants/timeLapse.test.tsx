import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Photo } from "../../api/plants";
import { accessibilityProblems } from "../../test/axe";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, server, signInAs } from "../../test/server";
import { hasTimeLapse } from "./timeLapse";

function photo(id: number, takenAt: string, caption = ""): Photo {
  return {
    id,
    plant_id: 7,
    image_url: `/media/photos/${String(id)}.webp`,
    thumbnail_url: `/media/photos/${String(id)}-thumb.webp`,
    width: 800,
    height: 600,
    taken_at: takenAt,
    caption,
    crop: null,
  };
}

// Newest first, as the API answers.
const photos = [
  photo(3, "2026-05-20T10:00:00Z", "New leaf"),
  photo(2, "2026-05-01T10:00:00Z"),
  photo(1, "2026-04-10T10:00:00Z"),
];

function withPhotos(items: Photo[]) {
  withPlant(montyPlant());
  const asked: string[] = [];
  server.use(
    http.get("*/api/v1/plants/7/photos", ({ request }) => {
      const url = new URL(request.url);
      asked.push(url.search);
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? 50);
      return HttpResponse.json({ items: items.slice(offset, offset + limit), count: items.length });
    }),
  );
  return asked;
}

describe("a growth time-lapse", () => {
  it("needs 3 photos over 4 weeks", () => {
    expect(hasTimeLapse(photos, 3)).toBe(true);
    expect(hasTimeLapse(photos.slice(0, 2), 2)).toBe(false);
    expect(
      hasTimeLapse([photos[0] as Photo, photos[1] as Photo, photo(9, "2026-05-10T10:00:00Z")], 3),
    ).toBe(false);
    expect(hasTimeLapse(photos.slice(0, 1), 60)).toBe(true); // more than were loaded
  });

  it("plays the photos oldest first, and stops at the newest", async () => {
    signInAs({ ...ada, role: "viewer" });
    const asked = withPhotos(photos);
    const { user } = renderApp("/plants/7");

    await user.click(await screen.findByRole("button", { name: "Time-lapse" }));
    const dialog = await screen.findByRole("dialog", { name: "Monty, photo by photo" });

    // Not before it's opened: the photos card asks for one page, the time-lapse for all.
    expect(asked.some((search) => search.includes("limit=100"))).toBe(true);
    expect(
      await within(dialog).findByRole("img", { name: /^Photo from Apr 10, 2026/ }),
    ).toBeVisible();
    const slider = within(dialog).getByRole("slider", { name: "Photo" });
    expect(slider).toHaveAttribute("aria-valuetext", expect.stringMatching(/^Apr 10, 2026/));
    expect(await accessibilityProblems(dialog)).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Play" }));
    expect(within(dialog).getByRole("button", { name: "Pause" })).toBeVisible();
    await waitFor(
      () => {
        expect(within(dialog).getByRole("button", { name: "Play" })).toBeVisible();
      },
      { timeout: 3000 },
    );
    expect(within(dialog).getByRole("img", { name: "New leaf" })).toBeVisible();
    expect(slider).toHaveAttribute("aria-valuenow", "2");
  });

  it("isn't offered for photos taken within a few weeks", async () => {
    signInAs({ ...ada, role: "viewer" });
    withPhotos([photos[0] as Photo, photos[1] as Photo]);
    renderApp("/plants/7");

    expect(await screen.findByRole("heading", { name: "Photos" })).toBeVisible();
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /^Photo from|New leaf/ })).toHaveLength(2);
    });
    expect(screen.queryByRole("button", { name: "Time-lapse" })).not.toBeInTheDocument();
  });
});
