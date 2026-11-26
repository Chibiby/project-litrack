import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PressFeedback } from "@/components/press-feedback";

afterEach(cleanup);

function SaveButton({ loading }: { loading: boolean }) {
  return (
    <>
      <PressFeedback />
      <Button loading={loading} loadingText="Saving…">
        Save changes
      </Button>
    </>
  );
}

const saveButton = () => screen.getByRole("button");

describe("Button press marks", () => {
  it("marks filled buttons light, outline dark, links not at all, and save buttons", () => {
    render(
      <>
        <Button>Sign in</Button>
        <Button variant="outline">Cancel</Button>
        <Button variant="link">Help</Button>
        <Button loadingText="Saving…">Save</Button>
        <Button loadingText="Deleting…">Delete</Button>
      </>,
    );
    expect(screen.getByText("Sign in").getAttribute("data-press")).toBe("light");
    expect(screen.getByText("Cancel").getAttribute("data-press")).toBe("dark");
    expect(screen.getByText("Help").hasAttribute("data-press")).toBe(false);
    expect(screen.getByText("Save").hasAttribute("data-save")).toBe(true);
    expect(screen.getByText("Delete").hasAttribute("data-save")).toBe(false);
  });
});

describe("Press sink", () => {
  // A popover or menu follows its trigger every frame, so a trigger that
  // shrinks on press drags the opening panel with it.
  it("sinks a plain button but not the trigger of a popover or menu", () => {
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q })) as unknown as typeof window.matchMedia;
    const animate = vi.fn(() => ({ onfinish: null, cancel() {} }) as unknown as Animation);
    const original = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = animate;
    try {
      render(
        <>
          <PressFeedback />
          <Button variant="outline">Plain</Button>
          <Button variant="outline" aria-haspopup="dialog">
            Calendar
          </Button>
        </>,
      );
      // jsdom has no PointerEvent: a MouseEvent named pointerdown carries the fields.
      const press = (el: HTMLElement) => {
        const ev = new MouseEvent("pointerdown", { bubbles: true, button: 0 });
        Object.defineProperty(ev, "pointerType", { value: "mouse" });
        el.dispatchEvent(ev);
      };
      const scaled = (el: HTMLElement) =>
        animate.mock.contexts.some((ctx, i) => ctx === el && JSON.stringify(animate.mock.calls[i]).includes("scale"));

      const plain = screen.getByText("Plain");
      press(plain);
      expect(scaled(plain)).toBe(true);

      const trigger = screen.getByText("Calendar");
      press(trigger);
      expect(scaled(trigger)).toBe(false);
    } finally {
      HTMLElement.prototype.animate = original;
    }
  });
});

describe("Saved tick", () => {
  it("draws after a save that ended with a success toast", async () => {
    const { rerender } = render(<SaveButton loading={false} />);
    rerender(<SaveButton loading />);
    await act(async () => {});
    act(() => {
      toast.success("Learner saved");
    });
    rerender(<SaveButton loading={false} />);

    await waitFor(() => expect(saveButton().querySelector("[data-press-saved]")).not.toBeNull());
    expect(saveButton().textContent).toContain("Saved");
  });

  it("stays plain when the save failed", async () => {
    const { rerender } = render(<SaveButton loading={false} />);
    rerender(<SaveButton loading />);
    await act(async () => {});
    act(() => {
      toast.error("Couldn't save");
    });
    rerender(<SaveButton loading={false} />);
    await act(async () => {});

    expect(saveButton().querySelector("[data-press-saved]")).toBeNull();
  });

  it("stays plain when nothing reported success", async () => {
    const { rerender } = render(<SaveButton loading={false} />);
    rerender(<SaveButton loading />);
    await act(async () => {});
    rerender(<SaveButton loading={false} />);
    await act(async () => {});

    expect(saveButton().querySelector("[data-press-saved]")).toBeNull();
  });
});
