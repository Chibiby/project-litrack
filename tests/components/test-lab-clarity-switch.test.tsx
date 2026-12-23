import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const recorder = vi.hoisted(() => ({ syncClarity: vi.fn(), stopClarity: vi.fn() }));
vi.mock("@/lib/clarity/recorder", () => recorder);
vi.mock("next/navigation", () => ({
  usePathname: () => "/teacher",
  useSearchParams: () => new URLSearchParams(),
}));

import { ClarityRecorder } from "@/components/clarity/clarity-recorder";
import { TestLabClarityBannerSwitch, TestLabClaritySwitch } from "@/components/clarity/test-lab-clarity-switch";

const ID = "abcdefgh12";
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CLARITY_PROJECT_ID", ID);
  window.sessionStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("Test Lab Clarity switch", () => {
  it("is off by default, and starts and stops recording of a demo session", () => {
    render(
      <>
        <TestLabClaritySwitch />
        <ClarityRecorder role="teacher" testLab />
      </>
    );
    const control = screen.getByRole("switch", { name: "Record with Clarity" });
    expect(control.getAttribute("aria-checked")).toBe("false");
    expect(recorder.syncClarity).not.toHaveBeenCalled();

    act(() => void fireEvent.click(control));
    expect(control.getAttribute("aria-checked")).toBe("true");
    expect(recorder.syncClarity).toHaveBeenCalledWith(ID, { role: "teacher", testLab: true });

    recorder.stopClarity.mockClear();
    act(() => void fireEvent.click(control));
    expect(recorder.stopClarity).toHaveBeenCalled();
  });

  it("does not affect a real teacher's session", () => {
    render(<ClarityRecorder role="teacher" />);
    expect(recorder.syncClarity).toHaveBeenCalledWith(ID, { role: "teacher", testLab: false });
  });

  it("is disabled with a reason, and absent from the banner, when Clarity is not set up", () => {
    vi.stubEnv("NEXT_PUBLIC_CLARITY_PROJECT_ID", "");
    render(
      <>
        <TestLabClaritySwitch />
        <TestLabClarityBannerSwitch />
        <ClarityRecorder role="teacher" />
      </>
    );
    expect(screen.getAllByRole("switch")).toHaveLength(1);
    expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/not set up/)).toBeTruthy();
    expect(recorder.syncClarity).not.toHaveBeenCalled();
  });
});
