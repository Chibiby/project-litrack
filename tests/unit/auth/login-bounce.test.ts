import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A login page opened with a still-valid session sends the user to their role
 * home; a missing or dead session leaves the form on screen (owner 2026-12-02).
 */

let cookieNames: string[] = [];
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => cookieNames.map((name) => ({ name, value: "x" })) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (p: string) => {
    throw new Error(`NEXT_REDIRECT:${p}`);
  },
}));
const peekCurrentUser = vi.fn();
vi.mock("@/lib/auth/session", () => ({ peekCurrentUser: () => peekCurrentUser() }));

import { redirectIfSignedIn } from "@/lib/auth/login-bounce";

describe("redirectIfSignedIn", () => {
  beforeEach(() => {
    cookieNames = [];
    peekCurrentUser.mockReset();
  });

  it("does nothing, and asks the database nothing, without a session cookie", async () => {
    cookieNames = ["theme"];
    await expect(redirectIfSignedIn("/login")).resolves.toBeUndefined();
    expect(peekCurrentUser).not.toHaveBeenCalled();
  });

  it("sends a signed-in School Head from /login to their home", async () => {
    cookieNames = ["litrack.session_token"];
    peekCurrentUser.mockResolvedValue({ role: "SCHOOL_HEAD" });
    await expect(redirectIfSignedIn("/login")).rejects.toThrow("NEXT_REDIRECT:/school-head");
  });

  it("sends a signed-in Super Admin from /admin/login to /admin", async () => {
    cookieNames = ["__Secure-litrack.session_token"];
    peekCurrentUser.mockResolvedValue({ role: "SUPER_ADMIN" });
    await expect(redirectIfSignedIn("/admin/login")).rejects.toThrow("NEXT_REDIRECT:/admin");
  });

  it("shows the form when the cookie is there but the session is expired or gone", async () => {
    cookieNames = ["litrack.session_token"];
    peekCurrentUser.mockResolvedValue(null);
    await expect(redirectIfSignedIn("/login")).resolves.toBeUndefined();
  });
});
