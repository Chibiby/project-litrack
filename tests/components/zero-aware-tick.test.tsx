import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { ZeroAwareTick, shortCategoryLabel } from "@/components/dashboard/zero-aware-tick";

function renderTick(props: { value: string; isZero: boolean; width?: number; count?: number }) {
  return render(
    <svg>
      <ZeroAwareTick
        x={10}
        y={20}
        payload={{ value: props.value, coordinate: 0, index: 0, offset: 0, tickCoord: 0, isShow: true }}
        width={props.width ?? 0}
        visibleTicksCount={props.count ?? 0}
        isZero={props.isZero}
        fill="black"
        index={0}
      />
    </svg>,
  );
}

describe("ZeroAwareTick", () => {
  it("shortens grade names", () => {
    expect(shortCategoryLabel("Kinder")).toBe("K");
    expect(shortCategoryLabel("Grade 10")).toBe("G10");
    expect(shortCategoryLabel("ALS")).toBe("ALS");
  });

  it("marks an empty grade with a 0 on the baseline", () => {
    const { container } = renderTick({ value: "Grade 4", isZero: true });
    const texts = [...container.querySelectorAll("text")].map((t) => t.textContent);
    expect(texts).toEqual(["0", "Grade 4"]);
    expect(container.querySelector("rect")).not.toBeNull();
  });

  it("draws no marker on a grade with learners", () => {
    const { container } = renderTick({ value: "Grade 1", isZero: false });
    expect(container.querySelector("rect")).toBeNull();
    expect(container.textContent).toBe("Grade 1");
  });

  it("uses the short label when columns are narrow", () => {
    const { container } = renderTick({ value: "Grade 3", isZero: false, width: 330, count: 11 });
    expect(container.textContent).toBe("G3");
  });
});
