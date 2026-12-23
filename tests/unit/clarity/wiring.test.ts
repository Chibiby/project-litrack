import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("Clarity wiring", () => {
  it("masks the whole document and nothing opts out", () => {
    expect(read("src/app/layout.tsx")).toContain('data-clarity-mask="true"');
  });

  it.each([
    "src/app/teacher/(app)/layout.tsx",
    "src/app/teacher/(onboarding)/layout.tsx",
    "src/app/school-head/(app)/layout.tsx",
    "src/app/school-head/(onboarding)/layout.tsx",
    "src/app/district/layout.tsx",
    "src/app/admin/layout.tsx",
  ])("%s mounts it through the server-side check", (path) => {
    expect(read(path)).toContain("<ClarityForUser user={user} />");
    expect(read(path)).not.toContain("<ClarityRecorder");
  });

  it("keeps full addresses out of document.referrer", () => {
    expect(read("next.config.mjs")).toContain('key: "Referrer-Policy", value: "strict-origin" }');
  });
});
