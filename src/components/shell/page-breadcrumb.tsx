"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";
import type { UserRole } from "@prisma/client";
import { getNavGroups, resolveBreadcrumb } from "@/lib/nav/nav-config";
import { cn } from "@/lib/utils";

const ROLE_ROOTS: { prefix: string; role: UserRole }[] = [
  { prefix: "/admin", role: "SUPER_ADMIN" },
  { prefix: "/school-head", role: "SCHOOL_HEAD" },
  { prefix: "/district", role: "DISTRICT_ADMIN" },
  { prefix: "/teacher", role: "TEACHER" },
];

/**
 * Home › section › page, above every banner title (owner request
 * 2026-11-27). The section and the owning row come from the sidebar's own
 * menu, so the trail always names what the sidebar shows. The last crumb is
 * the page's title; the owning row links back when the page sits below it
 * (a school's own page under Schools, say).
 */
export function PageBreadcrumb({ current, className }: { current: string; className?: string }) {
  const pathname = usePathname() ?? "";
  const root = ROLE_ROOTS.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  if (!root) return null;
  // Every row the role can have (the developer rows included), labels only.
  const { group, item } = resolveBreadcrumb(pathname, getNavGroups(root.role, [], { isDeveloperAdmin: true }));
  const showItem = item && item.label !== current;

  return (
    <nav aria-label="Breadcrumb" className={cn("mb-1 text-xs text-slate-600 dark:text-slate-300 sm:text-sm", className)}>
      <ol className="flex items-center gap-1 sm:flex-wrap">
        <li className="flex shrink-0 items-center">
          <Link
            href={root.prefix}
            className="rounded-sm p-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Home className="size-3.5 sm:size-4" aria-hidden />
            <span className="sr-only">Home</span>
          </Link>
        </li>
        {group ? (
          // Phones: the band leaves the trail about half the width, so the
          // section is left out and the trail stays on one line.
          <li className="flex shrink-0 items-center gap-1 max-sm:hidden">
            <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
            <span>{group}</span>
          </li>
        ) : null}
        {showItem ? (
          <li className="flex shrink-0 items-center gap-1">
            <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
            <Link
              href={item.href}
              className="rounded-sm hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.label}
            </Link>
          </li>
        ) : null}
        <li className="flex min-w-0 items-center gap-1">
          <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
          <span aria-current="page" className="truncate">
            {current}
          </span>
        </li>
      </ol>
    </nav>
  );
}
