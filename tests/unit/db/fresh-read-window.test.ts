import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The read-your-writes cookie is opened by the `action()` wrapper, not by
 * middleware on every Server Action. A cookie set on an action's response
 * makes Next refetch the whole page (`x-action-revalidated`), so stamping it
 * on read-only actions (the teacher alert checks) re-rendered every page twice
 * on load. These pin who opens the window and when.
 */

const set = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ set, has: () => false }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/errors/report", () => ({ reportError: () => "E-TESTREF1" }));

import { redirect } from "next/navigation";
import { action } from "@/lib/errors/action";
import { AppError } from "@/lib/errors/app-error";
import { openFreshReadWindow } from "@/lib/db/read-mode";
import { FRESH_READ_COOKIE, FRESH_READ_WINDOW_SECONDS } from "@/lib/db/read-consistency";

const original = process.env.LITRACK_DEPLOY_TARGET;

beforeEach(() => {
  set.mockClear();
  process.env.LITRACK_DEPLOY_TARGET = "cloudflare";
});

afterEach(() => {
  process.env.LITRACK_DEPLOY_TARGET = original;
});

describe("openFreshReadWindow", () => {
  it("sets the fresh-read cookie for the window on Cloudflare", async () => {
    await openFreshReadWindow();
    expect(set).toHaveBeenCalledWith(
      FRESH_READ_COOKIE,
      "1",
      expect.objectContaining({ maxAge: FRESH_READ_WINDOW_SECONDS, httpOnly: true, path: "/" }),
    );
  });

  it("does nothing off Cloudflare, where there is no query cache to skip", async () => {
    process.env.LITRACK_DEPLOY_TARGET = "node";
    await openFreshReadWindow();
    expect(set).not.toHaveBeenCalled();
  });

  it("never throws when cookies cannot be written", async () => {
    set.mockImplementationOnce(() => {
      throw new Error("Cookies can only be modified in a Server Action");
    });
    await expect(openFreshReadWindow()).resolves.toBeUndefined();
  });
});

describe("action() opens the window", () => {
  it("after the body succeeds", async () => {
    const run = action("save", async () => ({ ok: true as const }));
    await run();
    expect(set).toHaveBeenCalledTimes(1);
  });

  it("when the body redirects after a write, and still redirects", async () => {
    const run = action("create", async () => redirect("/teacher/learners"));
    await expect(run()).rejects.toThrow();
    expect(set).toHaveBeenCalledTimes(1);
  });

  it("not when the body fails", async () => {
    const run = action("refused", async () => {
      throw new AppError("AUTH_INCORRECT_PASSWORD");
    });
    await expect(run()).resolves.toMatchObject({ ok: false });
    expect(set).not.toHaveBeenCalled();
  });
});
