import { describe, expect, it } from "vitest";
import { snowProgram, type SnowFlakeSpec, type SnowScope } from "@/components/ui/snow-program";

/** A 2D context stub that only counts what the renderer draws. */
function fakeCanvas() {
  const calls = { drawImage: 0, clearRect: 0 };
  const ctx = new Proxy(
    {},
    {
      get: (_t, prop) => {
        if (prop === "drawImage") return () => (calls.drawImage += 1);
        if (prop === "clearRect") return () => (calls.clearRect += 1);
        return () => undefined;
      },
      set: () => true,
    }
  );
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  return { canvas, calls };
}

function flake(overrides: Partial<SnowFlakeSpec> = {}): SnowFlakeSpec {
  return {
    left: 50,
    size: 3,
    opacity: 0.5,
    fall: 30,
    delay: -10,
    sway: 20,
    star: false,
    phoneHidden: false,
    ...overrides,
  };
}

/** Runs the program the way the worker does: from its own source text. */
function runFromSource() {
  const frames: ((t: number) => void)[] = [];
  const scope: SnowScope = {
    onmessage: null,
    requestAnimationFrame: (cb) => frames.push(cb),
    cancelAnimationFrame: () => undefined,
    makeCanvas: () => fakeCanvas().canvas as unknown as HTMLCanvasElement,
  };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- mirrors the worker's Blob source
  new Function("scope", `(${snowProgram.toString()})(scope);`)(scope);
  return { scope, frames };
}

describe("snowProgram", () => {
  it("runs from its own source text, as the worker loads it", () => {
    const { scope, frames } = runFromSource();
    const { canvas, calls } = fakeCanvas();
    scope.onmessage?.({
      data: { type: "init", canvas, flakes: [flake(), flake({ star: true })], width: 1200, height: 800, dpr: 1, dark: true },
    });
    frames.shift()?.(16);
    expect(calls.clearRect).toBe(1);
    expect(calls.drawImage).toBe(2);
    expect(canvas.width).toBe(1200);
  });

  it("skips phone-hidden flakes below 768px wide", () => {
    const { scope, frames } = runFromSource();
    const { canvas, calls } = fakeCanvas();
    scope.onmessage?.({
      data: { type: "init", canvas, flakes: [flake(), flake({ phoneHidden: true })], width: 375, height: 812, dpr: 1, dark: false },
    });
    frames.shift()?.(16);
    expect(calls.drawImage).toBe(1);
  });

  it("stops drawing while the page is hidden", () => {
    const { scope, frames } = runFromSource();
    const { canvas } = fakeCanvas();
    scope.onmessage?.({
      data: { type: "init", canvas, flakes: [flake()], width: 800, height: 600, dpr: 1, dark: true },
    });
    scope.onmessage?.({ data: { type: "visible", visible: false } });
    frames.shift()?.(16); // the frame already asked for runs once
    expect(frames.length).toBe(0); // and asks for no next one
  });
});
