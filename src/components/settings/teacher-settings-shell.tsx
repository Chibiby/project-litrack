"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronRight, KeyRound, SlidersHorizontal, UserCircle, type LucideIcon } from "lucide-react";
import { PageHero } from "@/components/shell/page-hero";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

export type TeacherSettingsSection = "profile" | "security";

type NavRow =
  | { key: TeacherSettingsSection; label: string; icon: LucideIcon; href: string }
  | { key: string; label: string; icon: LucideIcon; href: null };

const ROWS: NavRow[] = [
  { key: "profile", label: "Profile", icon: UserCircle, href: "/teacher/settings/profile" },
  { key: "security", label: "Security", icon: KeyRound, href: "/teacher/settings/security" },
  { key: "preferences", label: "Account Preferences", icon: SlidersHorizontal, href: null },
  { key: "notifications", label: "Notifications", icon: Bell, href: null },
];

/**
 * The settings row the URL is on. The shell is mounted once by the settings
 * layout (so switching rows keeps the hero and this card on screen), which
 * means the active row comes from the pathname, not from each page.
 */
function useActiveSection(): TeacherSettingsSection | undefined {
  const pathname = usePathname();
  return ROWS.find(
    (r) => r.href !== null && (pathname === r.href || pathname.startsWith(`${r.href}/`))
  )?.key as TeacherSettingsSection | undefined;
}

function SettingsNavCard() {
  const active = useActiveSection();
  return (
    <Surface as="section" className="rounded-lg p-4">
      <h2 className="text-base font-semibold text-foreground">Settings</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Manage your account and preferences.</p>
      <nav aria-label="Settings" className="mt-3">
        <ul className="space-y-1">
          {ROWS.map((row) => {
            const Icon = row.icon;
            if (row.href === null) {
              // Announced but not built: inert text with no tab stop, as the
              // sidebar does for its "Soon" rows.
              return (
                <li key={row.key}>
                  <div
                    aria-disabled="true"
                    className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground/70"
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    <span className="flex-1 truncate">{row.label}</span>
                    <span
                      aria-hidden
                      className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-2xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Soon
                    </span>
                    <span className="sr-only">{`${row.label} — coming soon, not available yet`}</span>
                  </div>
                </li>
              );
            }
            const isActive = row.key === active;
            return (
              <li key={row.key}>
                <Link
                  href={row.href}
                  prefetch
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  {isActive ? (
                    <span
                      aria-hidden
                      className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-primary"
                    />
                  ) : null}
                  <Icon
                    aria-hidden
                    className={cn("size-4 shrink-0", isActive ? "text-primary" : "text-muted-foreground")}
                  />
                  <span className="flex-1 truncate">{row.label}</span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground lg:hidden" />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </Surface>
  );
}

/**
 * v2 chrome for the teacher's Settings pages: the page hero, then the Settings
 * card beside the page content. Admin and School Head keep `SettingsShell`.
 *
 * Below lg the content column is `display: contents`, so its children sit in
 * the same single-column grid as the Settings card; a child marked
 * `max-lg:order-first` (the profile page's Cancel / Save row) rises above it.
 */
export function TeacherSettingsShell({
  bannerSrc,
  children,
}: {
  bannerSrc: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHero
        bannerSrc={bannerSrc}
        artClassName="right-[calc(18%-305px)] sm:right-[calc(23%-272px)]"
        phoneMaskClassName="max-[439px]:[&>img]:[mask-image:linear-gradient(to_right,transparent_63%,black_68%)]"
        contentClassName="lg:min-h-[9.5rem] lg:py-4"
      >
        <h1 className="max-w-44 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:max-w-none sm:text-3xl lg:text-4xl">
          Profile Settings
        </h1>
        <p className="mt-2 max-w-44 text-sm leading-snug text-slate-600 dark:text-slate-300 sm:max-w-sm sm:text-base lg:max-w-md lg:text-lg lg:text-slate-800">
          Manage your account, professional information, and security preferences.
        </p>
      </PageHero>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <SettingsNavCard />
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">{children}</div>
      </div>
    </>
  );
}
