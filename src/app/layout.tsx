import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter } from "next/font/google";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import { SparkIntro } from "@/components/brand/spark-intro";
import { SparkIntroScript } from "@/components/brand/spark-intro-script";
import { ClientErrorListener } from "@/components/errors/client-error-listener";
import { SilentUpdater } from "@/components/app-update/silent-updater";
import { OfflineBanner } from "@/components/errors/offline-banner";
import { PressFeedback } from "@/components/press-feedback";
import { SaveShortcut } from "@/components/save-shortcut";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ThemeScript } from "@/components/theme/theme-script";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/**
 * Apspark brand faces, used only by the first-load intro overlay
 * (`apspark-preloader.js` reads these two variables). `preload: false` because
 * the intro plays on the entry routes once per tab: preloading them from every
 * page in the app would spend a request on the ~99% of navigations that never
 * draw the lockup. They are still self-hosted and swap in on the play.
 *
 * Archivo is a local file (Google's latin variable font, 400-700) rather than
 * next/font/google: on 2026-11-13 the Cloudflare build's fetch of it from
 * Google failed every time ("Can't resolve .../font/google/font") while the
 * same files downloaded fine by hand, which blocked the 2.61.0 deploy.
 */
const archivo = localFont({
  src: "./fonts/archivo-latin.woff2",
  weight: "400 700",
  variable: "--font-archivo",
  display: "swap",
  preload: false,
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "LITRACK — Learner Profiling & Literacy Tracking",
  description:
    "School learner profiling and literacy tracking for DepEd reading programs",
};

/**
 * Direction contract for the teacher dashboard (`/teacher`), seed db875848.
 * Emitted into the built markup so the shipped page can be audited against the
 * decision that produced it. The same contract heads
 * `src/components/dashboard/teacher/dashboard-body.tsx`.
 */
const DIRECTION_CONTRACT = [
  "THESIS: the teacher dashboard is a triage board that names learners, refusing the counter wall of metric cards that reports inventory instead of priority.",
  "OWN-WORLD: LITRACK's committed identity — blue-gray field, white Surface panels, blue primary, amber secondary, violet reserved for ARAL; status colour confined to discs, chips and cells, never a tinted card; Inter with tabular numerals on every figure.",
  "STORY: a teacher sees who is stuck, what is unmarked, and who moved a band, then clicks straight into the entry screen that fixes it.",
  "FIRST VIEWPORT: one dated scope line stating the week, grades and roster in words; then three lanes — Needs you now (violet, named learners with reasons), Open this week (unmarked work with counts), Moving up (band movement). The primary action is the lane row itself.",
  "FORM: Triage Lanes, index 3 of 7 grounded structures; seed db875848.",
  "FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance",
].join(" ");

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // Brand font variables sit on <html>, not <body>: the Spark intro overlay
    // is appended outside React's tree and would not inherit them otherwise.
    // The mask hides all page text and images from Microsoft Clarity, which
    // runs only on teacher and School Head pages (docs/privacy.md).
    <html
      lang="en"
      data-clarity-mask="true"
      className={`${archivo.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="impeccable-direction" content={DIRECTION_CONTRACT} />
        <ThemeScript />
        <SparkIntroScript />
      </head>
      <body className={`${inter.variable} min-h-screen font-sans antialiased`}>
        <ThemeProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
          >
            Skip to main content
          </a>
          {children}
          <SparkIntro />
          <Toaster richColors position="top-right" />
          <OfflineBanner />
          <ClientErrorListener />
          <SilentUpdater />
          <PressFeedback />
          <SaveShortcut />
        </ThemeProvider>
      </body>
    </html>
  );
}
