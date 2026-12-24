import { todayIso } from "../../lib/dates";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { Me } from "../../api/accounts";
import type { SitterLink } from "../../api/sitters";
import { montyPlant, withPlant } from "../../test/plant";
import { renderApp } from "../../test/render";
import { ada, builtinCareTypes, listOf, server, signInAs } from "../../test/server";
import { addDays } from "../today/grouping";

const gardener: Me = { ...ada, role: "gardener" };

const ana: SitterLink = {
  id: 3,
  sitter_name: "Ana",
  starts_on: "2026-04-15",
  ends_on: "2026-04-20",
  status: "open",
  created_by: "Ada",
  created_at: "2026-04-14T10:00:00Z",
};

/** The fake server's links, which POST adds to and DELETE takes from. */
function withLinks(links: SitterLink[]) {
  const sent: unknown[] = [];
  server.use(
    http.get("*/api/v1/household/members", () => HttpResponse.json([])),
    http.get("*/api/v1/household/invitations", () => HttpResponse.json([])),
    http.get("*/api/v1/household/sitter-links", () => HttpResponse.json(listOf(links))),
    http.post("*/api/v1/household/sitter-links", async ({ request }) => {
      const body = (await request.json()) as Record<string, string>;
      sent.push(body);
      const made = { ...ana, id: 9, sitter_name: body.sitter_name ?? "", status: "upcoming" };
      links.push(made as SitterLink);
      return HttpResponse.json(
        { ...made, url: "https://plants.example.com/sit/secret-token" },
        { status: 201 },
      );
    }),
    http.delete("*/api/v1/household/sitter-links/:id", ({ params }) => {
      links.splice(
        links.findIndex((link) => String(link.id) === params.id),
        1,
      );
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return sent;
}

async function sittersCard(): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { name: "Plant sitters" });
  return heading.closest("div.mantine-Paper-root") as HTMLElement;
}

describe("plant sitters in the household's settings", () => {
  it("shows a new link even when the list of links can't be loaded again", async () => {
    signInAs(ada);
    withLinks([]);
    const { user } = renderApp("/settings/household");
    const card = await sittersCard();
    await within(card).findByText("No links yet.");
    server.use(
      http.get("*/api/v1/household/sitter-links", () => new HttpResponse(null, { status: 500 })),
    );

    await user.type(within(card).getByRole("textbox", { name: /^Sitter's name/ }), "Ben");
    await user.click(within(card).getByRole("button", { name: "Make a link" }));

    expect(await within(card).findByRole("status")).toHaveTextContent(/^A link for Ben/);
  });

  it("makes a link for a week from today, shown once to copy or scan", async () => {
    signInAs(ada);
    const sent = withLinks([]);
    const { user } = renderApp("/settings/household");
    const card = await sittersCard();

    await user.type(within(card).getByRole("textbox", { name: /^Sitter's name/ }), "Ben");
    await user.click(within(card).getByRole("button", { name: "Make a link" }));

    expect(await within(card).findByRole("status")).toHaveTextContent(/^A link for Ben/);
    expect(sent).toEqual([
      { sitter_name: "Ben", starts_on: todayIso(), ends_on: addDays(todayIso(), 6) },
    ]);
    expect(within(card).getByRole("textbox", { name: "Link for Ben" })).toHaveValue(
      "https://plants.example.com/sit/secret-token",
    );
    expect(within(card).getByRole("img", { name: "QR code of the link for Ben" })).toBeVisible();
    // The list has the new link, but never its address.
    expect(await within(card).findByText("Upcoming")).toBeVisible();
  });

  it("checks the days before making a link", async () => {
    signInAs(ada);
    const sent = withLinks([]);
    const { user } = renderApp("/settings/household");
    const card = await sittersCard();
    await user.type(within(card).getByRole("textbox", { name: /^Sitter's name/ }), "Ben");
    const last = within(card).getByLabelText(/^Last day/);

    await user.clear(last);
    await user.type(last, addDays(todayIso(), -1));
    await user.click(within(card).getByRole("button", { name: "Make a link" }));
    expect(await within(card).findByText("The last day can't be before the first.")).toBeVisible();

    await user.clear(last);
    await user.type(last, addDays(todayIso(), 60));
    await user.click(within(card).getByRole("button", { name: "Make a link" }));
    expect(await within(card).findByText("A link can be open for up to 60 days.")).toBeVisible();
    expect(sent).toEqual([]);
  });

  it("lists the links and ends one early", async () => {
    signInAs(ada);
    withLinks([ana, { ...ana, id: 4, sitter_name: "Ben", status: "ended" }]);
    const { user } = renderApp("/settings/household");
    const card = await sittersCard();

    expect(await within(card).findByText("Open")).toBeVisible();
    expect(within(card).getByText("Ended")).toBeVisible();
    await user.click(within(card).getByRole("button", { name: "End Ana's link" }));
    const dialog = await screen.findByRole("dialog", { name: "End Ana's link?" });
    await user.click(within(dialog).getByRole("button", { name: "End link" }));

    await waitFor(() => {
      expect(within(card).queryByText("Ana")).not.toBeInTheDocument();
    });
    expect(within(card).getByRole("button", { name: "Remove Ben's link" })).toBeVisible();
  });

  it("is for Admins only", async () => {
    signInAs(gardener);
    server.use(http.get("*/api/v1/household/members", () => HttpResponse.json([])));
    renderApp("/settings/household");

    expect(await screen.findByRole("heading", { level: 1, name: "Household" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Plant sitters" })).not.toBeInTheDocument();
  });

  it("says in a plant's history which care a sitter did", async () => {
    signInAs(ada);
    withPlant(montyPlant());
    server.use(
      http.get("*/api/v1/plants/7/timeline", () =>
        HttpResponse.json({
          items: [
            {
              kind: "care",
              at: "2026-04-16T09:00:00Z",
              photo: null,
              care_event: {
                id: 1,
                plant_id: 7,
                care_type: builtinCareTypes[0],
                performed_at: "2026-04-16T09:00:00Z",
                performed_by: null,
                sitter_name: "Ana",
                notes: "",
                feedback: null,
                amount_ml: null,
                fertilizer: null,
                strength: null,
                skipped: false,
                estimated: false,
              },
            },
          ],
          next_cursor: null,
        }),
      ),
    );

    renderApp("/plants/7");

    expect(await screen.findByText("· by Ana (plant sitter)")).toBeVisible();
  });
});
