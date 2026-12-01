"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { TabNav, type TabNavItem } from "@/components/school-head/tab-nav";

/**
 * The tab bar of a section layout (`SchoolHeadSectionLayout`). It lives in the
 * layout, which is not re-rendered on tab changes, so the active tab comes
 * from the URL here, and a Super Admin's `?schoolId=` is carried onto every
 * tab link.
 */
export function SectionTabNav({ items, label }: { items: TabNavItem[]; label?: string }) {
  const pathname = usePathname();
  const schoolId = useSearchParams().get("schoolId");
  // Longest matching href wins, so a tab whose path extends another's lights alone.
  const active = items
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.key;
  const withSchool = (href: string) =>
    schoolId ? `${href}?schoolId=${encodeURIComponent(schoolId)}` : href;
  return (
    <TabNav
      label={label}
      inCard
      activeKey={active}
      items={items.map((i) => ({ ...i, href: withSchool(i.href) }))}
    />
  );
}
