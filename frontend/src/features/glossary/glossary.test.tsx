import { QueryClient } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { AppProviders } from "../../AppProviders";
import en from "../../i18n/locales/en.json";
import es from "../../i18n/locales/es.json";
import { renderApp } from "../../test/render";
import { ada, signInAs } from "../../test/server";
import { GLOSSARY_TERMS, isGlossaryTerm } from "./terms";
import { Term } from "./Term";
import { TermText } from "./TermText";

function renderSentence() {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: (
          <p>
            <TermText text="Light is counted in <dli>mol/m²/day</dli>, <bold>not</bold> lux." />
            <span>
              <TermText text="Watch the (<humidity>humidity</humidity>/<drainage>drainage</drainage>), both." />
            </span>
            Monty gets about 6 <Term term="dli" example="Monty's spot gets about 6 mol/m²/day." />{" "}
            and likes <Term term="indirectLight">bright light</Term>.
          </p>
        ),
      },
      { path: "/guide/glossary", element: <h1>The glossary</h1> },
    ],
    { initialEntries: ["/"] },
  );
  const user = userEvent.setup();
  render(
    <AppProviders queryClient={new QueryClient()} env="test">
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { router, user };
}

describe("glossary terms", () => {
  it("opens a term's explanation, example and source on a tap", async () => {
    const { user } = renderSentence();

    await user.click(screen.getByRole("button", { name: "Daily light integral (DLI)" }));

    const entry = await screen.findByRole("dialog");
    expect(within(entry).getByText(/^All the light a spot gets in one day/)).toBeVisible();
    expect(
      within(entry).getByText("For this plant: Monty's spot gets about 6 mol/m²/day."),
    ).toBeVisible();
    expect(within(entry).getByRole("link", { name: "Source: Purdue Extension" })).toHaveAttribute(
      "href",
      "https://www.extension.purdue.edu/extmedia/ho/ho-238-w.pdf",
    );
  });

  it("keeps the sentence's own words, and closes with Escape", async () => {
    const { user } = renderSentence();
    const term = screen.getByRole("button", { name: "bright light" });

    await user.click(term);
    expect(await screen.findByRole("dialog")).toBeVisible();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(term).toHaveFocus();
  });

  it("links to the term's entry in the glossary", async () => {
    const { router, user } = renderSentence();

    await user.click(screen.getByRole("button", { name: "bright light" }));
    await user.click(await screen.findByRole("link", { name: "Open the glossary" }));

    expect(router.state.location.pathname).toBe("/guide/glossary");
    expect(router.state.location.hash).toBe("#indirectLight");
  });

  it("marks the words a translation tags with a term, and shows other tags as words", async () => {
    const { user } = renderSentence();

    expect(screen.getByText(/^Light is counted in/)).toHaveTextContent(
      "Light is counted in mol/m²/day, not lux.",
    );
    expect(screen.queryByRole("button", { name: "not" })).not.toBeInTheDocument();
    expect(screen.getByText(/^Watch the/)).toHaveTextContent(
      "Watch the (humidity/drainage), both.",
    );
    await user.click(screen.getByRole("button", { name: "mol/m²/day" }));

    expect(await screen.findByRole("dialog")).toHaveTextContent(/^Daily light integral \(DLI\)/);
  });

  it("tags only glossary terms in the English texts", () => {
    const tagsIn = (tree: unknown): string[] =>
      typeof tree === "string"
        ? [...tree.matchAll(/<([A-Za-z]+)>/g)].map((match) => match[1] ?? "")
        : Object.values(tree as Record<string, unknown>).flatMap(tagsIn);
    const tags = tagsIn(en);

    expect(tags.length).toBeGreaterThan(20);
    expect(tags.filter((tag) => !isGlossaryTerm(tag))).toEqual([]);
  });

  it("has every term in English and Spanish", () => {
    for (const locale of [en, es]) {
      const terms: Record<string, { name: string; text: string }> = locale.glossary.terms;
      expect(Object.keys(terms).sort()).toEqual([...GLOSSARY_TERMS].sort());
      for (const { name, text } of Object.values(terms)) {
        expect(name).not.toBe("");
        expect(text).not.toBe("");
      }
    }
  });
});

describe("glossary page", () => {
  it("is in the care guide, and lists every term by name with its source", async () => {
    signInAs(ada);
    const { user } = renderApp("/guide");

    await user.click(await screen.findByRole("link", { name: /^Glossary/ }));

    expect(await screen.findByRole("heading", { level: 1, name: "Glossary" })).toBeVisible();
    const names = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(names).toHaveLength(GLOSSARY_TERMS.length);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
    const npk = screen.getByRole("heading", { name: "N-P-K" }).parentElement;
    expect(within(npk as HTMLElement).getByRole("link", { name: "Source: RHS" })).toBeVisible();
    const season = screen.getByRole("heading", { name: "The season" }).parentElement;
    expect(
      within(season as HTMLElement).getByText("How Sunfleck works, explained in its user guide."),
    ).toBeVisible();
  });
});
