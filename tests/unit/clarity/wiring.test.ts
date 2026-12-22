import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("Clarity wiring", () => {
  it("masks the whole document and nothing opts out", () => {
    expect(read("src/app/layout.tsx")).toContain('data-clarity-mask="true"');
  });

  it.each([
    ["src/app/teacher/(app)/layout.tsx", "TEACHER"],
    ["src/app/school-head/(app)/layout.tsx", "SCHOOL_HEAD"],
  ])("%s mounts it for the account's own session or a proven demo one only", (path, role) => {
    const source = read(path);
    expect(source).toContain(
      `{user.role === "${role}" && (!impersonating || testLab) && <ClarityRecorder testLab={testLab} />}`
    );
    expect(source).toContain("const testLab = impersonating && (await readTestLabSession(user));");
  });

  it("keeps full addresses out of document.referrer", () => {
    expect(read("next.config.mjs")).toContain('key: "Referrer-Policy", value: "strict-origin" }');
  });
});
