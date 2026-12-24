import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { startCareQueue } from "../../api/careQueue";
import { startKeptCare } from "../../api/keptCare";
import { noteReachable } from "../../api/reachable";

import { ada, apiError, server, signInAs } from "../../test/server";
import { renderApp, testQueryClient } from "../../test/render";

describe("first-run setup", () => {
  it("sends everyone to setup until the first account exists", async () => {
    server.use(http.get("*/api/v1/setup", () => HttpResponse.json({ needs_setup: true })));

    renderApp("/settings/household");

    expect(await screen.findByRole("heading", { name: "Welcome to Sunfleck" })).toBeVisible();
  });

  it("creates the account and opens the home page", async () => {
    let needsSetup = true;
    let sent: unknown;
    server.use(
      http.get("*/api/v1/setup", () => HttpResponse.json({ needs_setup: needsSetup })),
      http.post("*/api/v1/setup", async ({ request }) => {
        sent = await request.json();
        needsSetup = false;
        signInAs(ada);
        return HttpResponse.json(ada, { status: 201 });
      }),
    );
    const { user } = renderApp("/setup");

    await user.type(await screen.findByLabelText(/Your name/), "Ada");
    await user.type(screen.getByLabelText(/Email/), "ada@example.com");
    await user.type(screen.getByLabelText(/^Password/), "a long and unusual passphrase");
    await user.type(screen.getByLabelText(/Household name/), "Fern Gully");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
    expect(sent).toEqual({
      display_name: "Ada",
      email: "ada@example.com",
      password: "a long and unusual passphrase",
      household_name: "Fern Gully",
    });
  });

  it("shows why a password was rejected next to the field", async () => {
    server.use(
      http.get("*/api/v1/setup", () => HttpResponse.json({ needs_setup: true })),
      http.post("*/api/v1/setup", () =>
        apiError(422, "weak_password", { password: ["This password is too common."] }),
      ),
    );
    const { user } = renderApp("/setup");

    await user.type(await screen.findByLabelText(/Your name/), "Ada");
    await user.type(screen.getByLabelText(/Email/), "ada@example.com");
    await user.type(screen.getByLabelText(/^Password/), "password");
    await user.type(screen.getByLabelText(/Household name/), "Fern Gully");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("This password is too common.")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Please choose a stronger password.");
    // Focus moves to the field, so a screen reader reads why it was rejected.
    const password = screen.getByLabelText(/^Password/);
    await waitFor(() => {
      expect(password).toHaveFocus();
    });
    expect(password).toBeInvalid();
    expect(password).toHaveAccessibleDescription(/This password is too common\./);
  });

  it("marks fields as required without calling them wrong before they're filled in", async () => {
    server.use(http.get("*/api/v1/setup", () => HttpResponse.json({ needs_setup: true })));
    renderApp("/setup");

    await screen.findByLabelText(/Your name/);
    for (const label of [/Your name/, /Email/, /^Password/, /Household name/]) {
      const field = screen.getByLabelText(label);
      expect(field).toBeRequired();
      // Without the native attribute, Firefox and Safari don't call an empty field invalid.
      expect(field).not.toHaveAttribute("required");
      expect(field).not.toHaveAttribute("aria-invalid", "true");
    }
  });

  it("validates the form before sending it", async () => {
    server.use(http.get("*/api/v1/setup", () => HttpResponse.json({ needs_setup: true })));
    const { user } = renderApp("/setup");

    await user.type(await screen.findByLabelText(/Email/), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Enter a valid email address")).toBeVisible();
    expect(screen.getAllByText("Required")).toHaveLength(3);
    // Focus moves to the first field to fix, and each field says what's wrong with it.
    await waitFor(() => {
      expect(screen.getByLabelText(/Your name/)).toHaveFocus();
    });
    const password = screen.getByLabelText(/^Password/);
    expect(password).toBeInvalid();
    expect(password).toHaveAccessibleDescription(/Required/);
  });
});

describe("signing in", () => {
  it("asks signed-out people to sign in, then returns them to the page they wanted", async () => {
    let csrfHeader: string | null = null;
    server.use(
      http.post("*/_allauth/browser/v1/auth/login", ({ request }) => {
        csrfHeader = request.headers.get("X-CSRFToken");
        signInAs(ada);
        return HttpResponse.json({ status: 200 });
      }),
    );
    document.cookie = "csrftoken=secret-token";
    const { user, router } = renderApp("/settings/profile");

    await user.type(await screen.findByLabelText(/Email/), "ada@example.com");
    await user.type(screen.getByLabelText(/^Password/), "a long and unusual passphrase");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Profile" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/settings/profile");
    expect(csrfHeader).toBe("secret-token");
  });

  it("lets password managers fill in the email and password", async () => {
    renderApp("/sign-in");

    const email = await screen.findByLabelText(/Email/);
    expect(email).toHaveAttribute("name", "email");
    expect(email).toHaveAttribute("autocomplete", "username");
    const password = screen.getByLabelText(/^Password/);
    expect(password).toHaveAttribute("name", "password");
    expect(password).toHaveAttribute("autocomplete", "current-password");
  });

  it("points to what's missing", async () => {
    const { user } = renderApp("/sign-in");

    await user.type(await screen.findByLabelText(/Email/), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const password = screen.getByLabelText(/^Password/);
    await waitFor(() => {
      expect(password).toHaveFocus();
    });
    expect(password).toBeInvalid();
    expect(password).toHaveAccessibleDescription("Required");
    expect(screen.getByLabelText(/Email/)).toBeValid();
  });

  it("explains a wrong email or password", async () => {
    server.use(
      http.post("*/_allauth/browser/v1/auth/login", () =>
        HttpResponse.json(
          { status: 400, errors: [{ code: "email_password_mismatch", message: "x" }] },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderApp("/sign-in");

    await user.type(await screen.findByLabelText(/Email/), "ada@example.com");
    await user.type(screen.getByLabelText(/^Password/), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The email address or password is incorrect.",
    );
  });

  it("skips the sign-in page for people who are already signed in", async () => {
    signInAs(ada);

    renderApp("/sign-in");

    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
  });

  it("signs out from the account menu", async () => {
    signInAs(ada);
    server.use(
      http.delete("*/_allauth/browser/v1/auth/session", () => {
        server.use(http.get("*/api/v1/me", () => apiError(401, "not_authenticated")));
        return HttpResponse.json({ status: 401 }, { status: 401 });
      }),
    );
    const { user, router } = renderApp("/plants");

    await user.click(await screen.findByRole("button", { name: /^Account menu/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
    // Signing in again starts afresh, rather than returning to the last page.
    expect(router.state.location.search).toBe("");
  });

  it("asks first when care hasn't been sent yet, and keeps it for that person", async () => {
    signInAs(ada);
    server.use(
      http.delete("*/_allauth/browser/v1/auth/session", () => {
        server.use(http.get("*/api/v1/me", () => apiError(401, "not_authenticated")));
        return HttpResponse.json({ status: 401 }, { status: 401 });
      }),
    );
    const key = `sunfleck-kept-care-${String(ada.id)}`;
    const care = (id: string) => ({
      care: {
        plantId: 1,
        plantNames: ["Monty"],
        care: { body: { care_type_id: 1, notes: "", skipped: false }, at: 1, id },
      },
    });
    localStorage.setItem(key, JSON.stringify([care("a"), care("b")]));
    const { user } = renderApp("/plants");
    const signOut = async () => {
      await user.click(await screen.findByRole("button", { name: /^Account menu/ }));
      await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    };

    await signOut();
    const question = await screen.findByRole("dialog", { name: "Sign out?" });
    expect(question).toHaveTextContent(
      "2 cares haven't been sent yet. They'll stay on this phone until you sign in again.",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: "Plants" })).toBeVisible();

    await signOut();
    await user.click(await screen.findByRole("button", { name: "Sign out anyway" }));

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
    expect(JSON.parse(localStorage.getItem(key) ?? "[]")).toHaveLength(2);
    localStorage.clear();
  });

  describe("with care that can't be sent yet", () => {
    /** Signed in with one care waiting to send, as Sunfleck can't take it yet. */
    async function waiting(signOut: () => Response) {
      signInAs(ada);
      let accepting = false;
      const sent: unknown[] = [];
      server.use(
        http.post("*/api/v1/plants/1/care-events", async ({ request }) => {
          if (!accepting) return HttpResponse.error();
          sent.push(await request.json());
          return HttpResponse.json({ id: 9 }, { status: 201 });
        }),
        http.delete("*/_allauth/browser/v1/auth/session", signOut),
      );
      localStorage.setItem(
        `sunfleck-kept-care-${String(ada.id)}`,
        JSON.stringify([
          {
            care: {
              plantId: 1,
              plantNames: ["Monty"],
              care: { body: { care_type_id: 1, notes: "", skipped: false }, at: 1, id: "a" },
            },
          },
        ]),
      );
      const client = testQueryClient();
      startCareQueue(client);
      const stop = startKeptCare(client);
      const { user } = renderApp("/plants", client);
      await user.click(await screen.findByRole("button", { name: /^Account menu/ }));
      await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
      accepting = true;
      await user.click(await screen.findByRole("button", { name: "Sign out anyway" }));
      return { sent, stop };
    }

    afterEach(() => {
      localStorage.clear();
      noteReachable(true);
    });

    it("doesn't send it as they sign out", async () => {
      const { sent, stop } = await waiting(() => {
        server.use(http.get("*/api/v1/me", () => apiError(401, "not_authenticated")));
        return HttpResponse.json({ status: 401 }, { status: 401 });
      });

      expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(sent).toHaveLength(0);
      stop();
    });

    it("sends it after all when signing out fails", async () => {
      const { sent, stop } = await waiting(() => apiError(500, "unexpected"));

      await waitFor(() => {
        expect(sent).toHaveLength(1);
      });
      stop();
    });
  });
});

describe("passwords", () => {
  beforeEach(() => {
    server.use(
      http.get("*/_allauth/browser/v1/auth/password/reset", ({ request }) =>
        request.headers.get("X-Password-Reset-Key") === "abc-123"
          ? HttpResponse.json({ status: 200 })
          : HttpResponse.json(
              {
                status: 400,
                errors: [{ code: "invalid_password_reset", message: "x", param: "key" }],
              },
              { status: 400 },
            ),
      ),
    );
  });

  it("says who can help when the server doesn't send email", async () => {
    server.use(
      http.get("*/api/v1/setup", () =>
        HttpResponse.json({ needs_setup: false, email_configured: false }),
      ),
    );
    renderApp("/forgot-password");

    expect(await screen.findByText(/This Sunfleck doesn't send email/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Send link" })).not.toBeInTheDocument();
  });

  it("confirms that a reset link was requested", async () => {
    server.use(
      http.post("*/_allauth/browser/v1/auth/password/request", () =>
        HttpResponse.json({ status: 200 }),
      ),
    );
    const { user } = renderApp("/forgot-password");

    await user.type(await screen.findByLabelText(/Email/), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Send link" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "If an account exists for ada@example.com",
    );
  });

  it("sets a new password from a reset link and signs in", async () => {
    let sent: unknown;
    server.use(
      http.post("*/_allauth/browser/v1/auth/password/reset", async ({ request }) => {
        sent = await request.json();
        signInAs(ada);
        return HttpResponse.json({ status: 200 });
      }),
    );
    const { user } = renderApp("/reset-password/abc-123");

    await user.type(await screen.findByLabelText(/^New password/), "a fresh passphrase");
    await user.type(screen.getByLabelText(/Repeat/), "a fresh passphrase");
    await user.click(screen.getByRole("button", { name: "Save password" }));

    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
    expect(sent).toEqual({ key: "abc-123", password: "a fresh passphrase" });
  });

  it("checks that both new passwords match", async () => {
    const { user } = renderApp("/reset-password/abc-123");

    await user.type(await screen.findByLabelText(/^New password/), "one passphrase");
    await user.type(screen.getByLabelText(/Repeat/), "another passphrase");
    await user.click(screen.getByRole("button", { name: "Save password" }));

    expect(await screen.findByText("The passwords don't match")).toBeVisible();
  });

  it("says a reset link was used before asking for a new password", async () => {
    renderApp("/reset-password/used");

    expect(await screen.findByRole("heading", { name: "This link doesn't work" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("invalid or has already been used");
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    expect(document.title).toBe("This link doesn't work · Sunfleck");
  });
});

describe("invitations", () => {
  it("greets the invited person and creates their account", async () => {
    let previews = 0;
    server.use(
      http.get("*/api/v1/invitations/:token", () => {
        previews += 1;
        return HttpResponse.json({
          household_name: "Fern Gully",
          email: "basil@example.com",
          role: "gardener",
          invited_by: "Ada",
        });
      }),
      http.post("*/api/v1/invitations/:token/accept", () => {
        signInAs({ ...ada, id: 2, email: "basil@example.com", display_name: "Basil" });
        return HttpResponse.json(ada, { status: 201 });
      }),
    );
    const { user } = renderApp("/invite/tok");

    expect(await screen.findByRole("heading", { name: "Join Fern Gully" })).toBeVisible();
    expect(
      screen.getByText(/Ada invited you to Sunfleck. Your role: Gardener. Add and edit plants/),
    ).toBeVisible();
    // Shown read-only (not disabled), so a password manager saves it with the new password.
    const email = screen.getByLabelText(/Email/);
    expect(email).toHaveValue("basil@example.com");
    expect(email).toHaveAttribute("readonly");
    expect(email).toBeEnabled();
    await user.type(screen.getByLabelText(/Your name/), "Basil");
    await user.type(screen.getByLabelText(/^Password/), "a long and unusual passphrase");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Today" })).toBeVisible();
    // The used-up invitation must not be fetched again (it would briefly show "invalid").
    expect(previews).toBe(1);
  });

  it("explains an invalid invitation link", async () => {
    server.use(http.get("*/api/v1/invitations/:token", () => apiError(404, "invitation_invalid")));

    renderApp("/invite/expired");

    expect(await screen.findByRole("alert")).toHaveTextContent("invalid, already used, or expired");
  });

  it("doesn't blame the invitation when Sunfleck has a problem, and says who's signed in", async () => {
    signInAs(ada);
    let broken = true;
    server.use(
      http.get("*/api/v1/invitations/:token", () =>
        broken
          ? apiError(500, "server_error")
          : HttpResponse.json({
              household_name: "Fern Gully",
              email: "basil@example.com",
              role: "admin",
              invited_by: null,
            }),
      ),
    );
    const { user } = renderApp("/invite/tok");

    expect(
      await screen.findByRole("heading", { name: "The invitation couldn't be loaded" }),
    ).toBeVisible();
    broken = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Join Fern Gully" })).toBeVisible();
    expect(screen.getByText(/You're signed in as Ada/)).toBeVisible();
  });
});

describe("unknown pages", () => {
  it("shows a not-found page, with the menu", async () => {
    signInAs(ada);
    renderApp("/no/such/page");

    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Plants" })[0]).toBeVisible();
  });
});
