import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/nav/prefetch-link", () => ({
  PrefetchLink: ({
    href,
    children,
    className,
  }: {
    href: string;
    children?: ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import {
  SchoolAttentionPanel,
  SchoolQuickActionsPanel,
} from "@/components/dashboard/school-head/attention-panel";

afterEach(cleanup);

describe("SchoolAttentionPanel done rows (owner 2026-12-01)", () => {
  it("marks a finished task with a check and tells screen readers it is done", () => {
    render(
      <SchoolAttentionPanel
        items={[
          {
            id: "open",
            label: "Approve teacher registrations",
            detail: "x",
            href: "/a",
            badge: "2 waiting",
            tone: "amber",
          },
          {
            id: "done:year",
            label: "Active school year set",
            detail: "S.Y. 2026-2027",
            href: "/y",
            badge: null,
            tone: "muted",
            done: true,
          },
        ]}
      />,
    );
    const done = screen.getByRole("link", {
      name: /Done: Active school year set/,
    });
    expect(done.querySelector("svg.lucide-circle-check")).not.toBeNull();
    const open = screen.getByRole("link", {
      name: /Approve teacher registrations/,
    });
    expect(open.textContent).not.toContain("Done:");
    expect(open.querySelector("svg.lucide-circle-check")).toBeNull();
  });

  it("shows only the task title, not its detail line", () => {
    render(
      <SchoolAttentionPanel
        items={[
          {
            id: "open",
            label: "Approve teacher registrations",
            detail: "They cannot sign in until you decide",
            href: "/a",
            badge: "1 waiting",
            tone: "amber",
          },
        ]}
      />,
    );
    expect(screen.getByText("Approve teacher registrations")).toBeTruthy();
    expect(screen.queryByText("They cannot sign in until you decide")).toBeNull();
  });
});

describe("SchoolQuickActionsPanel", () => {
  it("lays the four actions out in one column", () => {
    render(
      <SchoolQuickActionsPanel
        isSuperAdminView={false}
        announcementsHref="/a"
        transferHref="/t"
        teachersHref="/m"
        reportsHref="/r"
      />,
    );
    const list = screen.getAllByRole("listitem")[0]!.parentElement!;
    expect(list.className).toContain("grid-cols-1");
    expect(list.className).not.toContain("grid-cols-2");
    expect(screen.getAllByRole("link")).toHaveLength(4);
  });
});
