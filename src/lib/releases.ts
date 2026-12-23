/**
 * What version this app is, and what changed in each one.
 *
 * This file is the source of truth. `package.json` mirrors it and a test in
 * `tests/unit/releases.test.ts` fails if the two drift, because the version a
 * user is shown and the version npm reports must be the same string.
 *
 * Deliberately NOT `server-only`: the "what's new" modal is a client component
 * and reads the same array the server does. There is nothing here but committed
 * copy — no I/O, no secrets — so both sides sharing it is safe and keeps one
 * list rather than two that can disagree.
 *
 * Every push to main that changes `src/` or `prisma/` adds an entry here and
 * bumps `package.json` in the same push (CLAUDE.md § Releases; a PreToolUse hook
 * in `.claude/settings.json` blocks the push otherwise). No migration, no admin
 * screen, no separate CHANGELOG to fall out of date.
 *
 * Semver, as this project uses it:
 *   patch  (1.2.X) the push holds only fixes
 *   minor  (1.X.0) the push holds at least one feature
 *   major  (X.0.0) only when the project owner says so
 */
/**
 * Who a note is written for. Mirrors Prisma's `UserRole` by hand rather than
 * importing it: this module is shared with the client, and pulling
 * `@prisma/client` into it for three string literals would drag the generated
 * client into the browser bundle.
 */
export type ReleaseAudience = "SUPER_ADMIN" | "SCHOOL_HEAD" | "TEACHER" | "DISTRICT_ADMIN";

/**
 * One line of "what changed".
 *
 * A bare string is for everybody — the default, and what nearly every note
 * should be. The object form restricts a note to the roles that can act on it,
 * and exists for one reason: a note can itself disclose something. "A Super
 * Admin can read back the password a School Head chose" tells every School Head
 * in the country that someone else can see the password they picked, which is a
 * privacy matter and not theirs to learn from a changelog. Restrict a note when
 * reading it would disclose a capability over the reader's own data; do not
 * restrict one merely because it is about a screen the reader cannot open.
 */
export type ReleaseNote =
  | string
  | { text: string; roles: readonly ReleaseAudience[] };

export type Release = {
  /** Semver, no leading "v". */
  version: string;
  /** `YYYY-MM-DD`. Local calendar date of the release, not a timestamp. */
  date: string;
  /** One line, sentence case. */
  title: string;
  /**
   * Whether to interrupt the user with the modal.
   *
   * Independent of the semver level on purpose. "Big revision" is an editorial
   * judgement, not an arithmetic one: a patch that changes what a teacher sees
   * on Monday may deserve the modal, and a minor that only touches the admin
   * console may not. Decided per release.
   */
  announce: boolean;
  /**
   * What changed, in the user's language, not the codebase's. Read through
   * `visibleFixes`, never directly — a restricted note must not reach a reader
   * it was not written for.
   */
  fixes: readonly ReleaseNote[];
  /**
   * A one-time welcome for a landmark release. When present, the update modal
   * becomes the welcome screen for every account that has not yet
   * acknowledged this version or a later one — see `welcomeRelease`.
   */
  welcome?: ReleaseWelcome;
};

/** Icon keys the welcome modal knows how to draw. Strings, so this module stays client-safe and icon-free. */
export type ReleaseHighlightIcon =
  | "profiling"
  | "reports"
  | "analytics"
  | "mobile"
  | "speed"
  | "workflow"
  | "dashboard"
  | "learners"
  | "aral"
  | "teachers"
  | "checklist"
  | "schools"
  | "help";

/** Tints the welcome cards use; the same families as the dashboard stat cards. */
export type ReleaseHighlightTone = "violet" | "emerald" | "blue" | "amber" | "rose" | "purple";

/** Languages the welcome can be read in. Patch notes stay English. */
export type WelcomeLocale = "en" | "fil";

export type LocalizedText = Readonly<Record<WelcomeLocale, string>>;

export type ReleaseHighlight = {
  icon: ReleaseHighlightIcon;
  tone: ReleaseHighlightTone;
  title: LocalizedText;
  body: LocalizedText;
  /** Same rule as a restricted `ReleaseNote`: omit for everybody. */
  roles?: readonly ReleaseAudience[];
};

/** One screen of the short tour behind "Let's Get Started". */
export type ReleaseGuideStep = {
  icon: ReleaseHighlightIcon;
  tone: ReleaseHighlightTone;
  title: LocalizedText;
  body: LocalizedText;
  /** The page "Show me" opens. Omit for a step that is not about one page. */
  href?: string;
  roles?: readonly ReleaseAudience[];
};

export type ReleaseWelcome = {
  /** Large line at the top of the modal. */
  headline: LocalizedText;
  /** One or two sentences under the headline. */
  intro: LocalizedText;
  highlightsTitle: LocalizedText;
  highlightsSubtitle: LocalizedText;
  highlights: readonly ReleaseHighlight[];
  guide: readonly ReleaseGuideStep[];
};

/**
 * Newest first. The order is load-bearing — `APP_VERSION` is the head, and a
 * test enforces strict descending order so it cannot quietly stop being true.
 */
export const RELEASES: readonly Release[] = [
  {
    version: "3.11.0",
    date: "2026-12-23",
    title: "Click maps for every role",
    announce: true,
    fixes: [
      "Clarity now shows us how every role uses LITRACK, so we can improve the pages you use. Text, images and what you type stay hidden, and password, profile, settings and search pages are not included.",
      "Clarity no longer receives a scrambled code made from what you type.",
      { text: "In Clarity, filter by the role tag to compare teachers, School Heads, district admins and admins.", roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    version: "3.10.0",
    date: "2026-12-23",
    title: "Click maps to help us improve LITRACK",
    announce: true,
    fixes: [
      "The Privacy Policy now covers Microsoft Clarity, which shows us where teachers and School Heads click and scroll.",
      { text: "Clarity helps us find pages that are hard to use. Text, images and what you type are hidden before anything is sent. Password, profile, settings and search pages are not included.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "Test Lab has a Record with Clarity switch for demo teachers and School Heads. Admin accounts are never recorded.", roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    version: "3.9.0",
    date: "2026-12-16",
    title: "End of term summary by grade level",
    announce: true,
    fixes: [
      "The division's End of term summary now counts each subject once, however a school named it.",
      { text: "A subject a school added under its own name, like Math, Mathematics, Makabansa, Values Education or EPP, now joins the matching subject. Araling Panlipunan and Makabansa share one column, as do GMRC and Values Education, and TLE and EPP.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "On the Overall view, grade levels are the columns and each subject has two rows: the average grade and the learners scoring 80 or above.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "The End of term PDF uses the same layout, without the Count and Base columns and without subjects that have no grades.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "Division Summary exports to Excel as plain rows and columns, ready to sort and filter, with the term and school year in the first line.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "3.8.0",
    date: "2026-12-12",
    title: "One LLC Report for all sections",
    announce: true,
    fixes: [
      "The LLC Report is now one entry per subject per term for all its sections, with the percents and the feedback in the same form.",
      { text: "Fill in the percents for all your sections together, then the two feedback answers, and submit once. A report you sent earlier by section needs to be filled in again this way.", roles: ["TEACHER"] },
      { text: "On Subject Assignment, View shows the teacher's percents and feedback together.", roles: ["SCHOOL_HEAD"] },
    ],
  },
  {
    version: "3.7.0",
    date: "2026-12-12",
    title: "LLC Report by percent, with feedback",
    announce: true,
    fixes: [
      "Every teacher now sees LLC in the side menu. It opens for teachers assigned English or Filipino.",
      { text: "The LLC Report now asks, for each competency, what percent of learners did not master it. Drag the slider or click the number to type it. Leave it at 0% when every learner mastered it.", roles: ["TEACHER"] },
      { text: "After the last section, a short feedback finishes the term: the hardest competencies, and the practices you used to resolve them, 10 to 100 words each.", roles: ["TEACHER"] },
      { text: "What you enter is kept on this device until you submit, so a refresh or a lost connection does not lose it.", roles: ["TEACHER"] },
      { text: "Unfinished LLC Reports now show in Needs your attention.", roles: ["TEACHER"] },
      { text: "Compliance now has an LLC Report column, and Subject Assignment shows each teacher's percents and feedback.", roles: ["SCHOOL_HEAD"] },
    ],
  },
  {
    version: "3.6.0",
    date: "2026-12-12",
    title: "LLC Report: tick the competencies",
    announce: true,
    fixes: [
      "The LLC Report page now has English and Filipino tabs.",
      { text: "For First Term, you now tick the least learned competencies from the DepEd list instead of typing them: Filipino in Grades 1 to 3, English in Grades 2 and 3. You can still add one that is not listed.", roles: ["TEACHER"] },
    ],
  },
  {
    version: "3.5.0",
    date: "2026-12-12",
    title: "Grade 1 has Filipino",
    announce: true,
    fixes: [
      "Grade 1 now has a Filipino subject, right after Language, on every school's End of Terms sheet.",
      { text: "On Subject Assignment you can now choose the teacher of Grade 1 Filipino. That teacher gets the LLC Report for it.", roles: ["SCHOOL_HEAD"] },
    ],
  },
  {
    version: "3.4.0",
    date: "2026-12-11",
    title: "School Heads can remove learners",
    announce: true,
    fixes: [
      "School Heads can now remove any learner in their school, and restore them within 30 days.",
      { text: "Click a learner on your Learners page to find the new Remove button. It works for every learner in your school, even one with no teacher, and it asks for a reason first.", roles: ["SCHOOL_HEAD"] },
      { text: "Removed by mistake? Open the Removed learners tab and press Restore within 30 days.", roles: ["SCHOOL_HEAD"] },
    ],
  },
  {
    version: "3.3.0",
    date: "2026-12-10",
    title: "Subject Assignment, the LLC Report and no-adviser alerts",
    announce: true,
    fixes: [
      "English and Filipino now have an LLC (Least Learned Competencies) Report, one for each section every term.",
      { text: "School has a new Subject Assignment tab. Choose the teacher of each grade's English and Filipino, and see which sections have their LLC Report and End of Terms grades.", roles: ["SCHOOL_HEAD"] },
      { text: "Sections that have learners but no adviser now show a count on School and on Grade and Section, and are marked yellow in the list. The yellow box about them is gone from the dashboard.", roles: ["SCHOOL_HEAD"] },
      { text: "When your School Head assigns you English or Filipino, LLC appears in your side menu. List the competencies your learners found hardest and your planned help.", roles: ["TEACHER"] },
      { text: "Your side menu is tidier. Learners sits under Dashboard, and one Reports section holds Term Grades (was End of Terms Reports), BOSY, MOSY, LLC and Export (was Reports).", roles: ["TEACHER"] },
    ],
  },
  {
    version: "3.2.2",
    date: "2026-12-10",
    title: "The logo's Santa hat sits straight",
    announce: false,
    fixes: ["The Santa hat now sits on the middle of the ARAL logo."],
  },
  {
    version: "3.2.1",
    date: "2026-12-10",
    title: "Neater pages on phones and tablets",
    announce: true,
    fixes: [
      "Pages are shorter on a phone. Summary cards are smaller and charts start folded, so your lists come first. Tap a chart's name to open it.",
      "Tabs no longer look cut off on a phone. They fade at the edge, and you swipe to see the rest.",
      "The assistant button now moves out of the way when you scroll down.",
      "Big numbers no longer show 0 while the page is loading.",
      {
        text: "The MOSY and BOSY Reports fit a tablet with no sideways scrolling, and learner names show in full.",
        roles: ["TEACHER"],
      },
      {
        text: "The Kindergarten checklist opens one domain at a time on a phone.",
        roles: ["TEACHER"],
      },
      {
        text: "The Compliance list is much shorter on a phone, and Audit history now uses plain words.",
        roles: ["SCHOOL_HEAD"],
      },
    ],
  },
  {
    version: "3.2.0",
    date: "2026-12-10",
    title: "Easier attendance and reading levels on phones",
    announce: true,
    fixes: [
      "Weekly Attendance and Monthly Reading Level now fit your phone or tablet, with no more scrolling sideways.",
      {
        text: "The buttons above those lists are smaller, so you see your learners sooner. Sort, bulk actions and save are now icons.",
        roles: ["TEACHER"],
      },
    ],
  },
  {
    version: "3.1.0",
    date: "2026-12-10",
    title: "Change ARAL tutors in bulk",
    announce: true,
    fixes: [
      {
        text: "You can now give several ARAL learners to another tutor at once. On the Learners page, check the learners, then choose Change ARAL tutor in Bulk actions.",
        roles: ["TEACHER"],
      },
      "End of Terms subjects for Grades 2 to 6 now follow the same standard order in every school. School Heads can still change the order.",
      "You can now search for a tutor when you enroll learners in ARAL.",
      "The page no longer freezes after you enroll learners in ARAL from Bulk actions.",
    ],
  },
  {
    version: "3.0.0",
    date: "2026-12-09",
    title: "Welcome to LITRACK v3",
    announce: true,
    fixes: [
      "Welcome to LITRACK v3! Every page now has the new look: clear glass cards, plain page titles and a calmer dashboard.",
      "Your dashboard now has the same layout for every role, with Needs your attention beside your figures.",
      {
        text: "District Admins get the Division's layout, limited to their own districts: a dashboard, plus lists of learners, teachers, School Heads, schools and ARAL tutors.",
        roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
      {
        text: "Deleted learners and IP learners are now tabs on the Learners page, not separate menu items.",
        roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
      "A Christmas theme for the holidays: gentle falling snow and a Santa hat on the logo. It is temporary and will be removed after the season.",
      "There is half as much falling snow as before, so pages stay easy to read.",
    ],
  },
  {
    version: "2.88.4",
    date: "2026-12-07",
    title: "A simpler dashboard",
    announce: true,
    fixes: [
      "Your dashboard no longer has a Quick Actions card. The side menu takes you to the same pages.",
      {
        text: "Needs your attention now fills the space beside your figures.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "The dashboard keeps to blue: Active schools, finished checks and rising trends no longer show in green.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Cards cut off by the header or the bottom of the window no longer flicker.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.88.3",
    date: "2026-12-03",
    title: "A better-looking Santa hat on the logo",
    // A tiny visual touch: listed at /releases, no pop-up for anyone.
    announce: false,
    fixes: [
      {
        text: "Nothing changes on your pages in this update; it only touches the Super Admin console.",
        roles: ["TEACHER", "SCHOOL_HEAD", "DISTRICT_ADMIN"],
      },
      {
        text: "The Santa hat on the LITRACK logo is redrawn: a round red crown with a floppy tip, a fur brim and a pom-pom.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.88.2",
    date: "2026-12-03",
    title: "The logo's Santa hat faces the other way",
    // A tiny visual touch: listed at /releases, no pop-up for anyone.
    announce: false,
    fixes: [
      {
        text: "Nothing changes on your pages in this update; it only touches the Super Admin console.",
        roles: ["TEACHER", "SCHOOL_HEAD", "DISTRICT_ADMIN"],
      },
      {
        text: "The Santa hat on the LITRACK logo now tips the other way.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.88.1",
    date: "2026-12-03",
    title: "Holiday touches in the Super Admin console",
    // Small visual touches: listed at /releases, no pop-up for anyone.
    announce: false,
    fixes: [
      {
        text: "Nothing changes on your pages in this update; it only touches the Super Admin console.",
        roles: ["TEACHER", "SCHOOL_HEAD", "DISTRICT_ADMIN"],
      },
      {
        text: "The School Heads and District Admins lists no longer repeat the page name beside the search box, like Learners and Teachers.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "More snow falls behind the console, and the LITRACK logo wears a Santa hat for the holidays.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.88.0",
    date: "2026-12-03",
    title: "A new look for the Super Admin console",
    announce: true,
    fixes: [
      "If you open the sign-in page while you are still signed in, LITRACK now takes you straight to your home page.",
      {
        text: "The dashboard has a new layout: enrolment and ARAL figures with trend chips, a progress chart, an attendance trend you can switch between this month, this week and this school year, and Quick Actions at the top.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Learners, Teachers, School Heads, Schools, District Admins and Transfers share one layout: figures and a chart on top, tabs over the list, and a panel beside the list that shows the person or school you click.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Every list has search, filters, sort, column choice, rows per page, a compact row spacing switch and Export to Excel in one toolbar.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "The header, side menu and cards are clear glass, and the console opens in dark mode unless you picked light.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Pages show their real shape while they load, and the demo school no longer appears in any admin list or count.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.87.1",
    date: "2026-11-25",
    title: "Faster summaries and learner lists",
    announce: false,
    fixes: [
      "The all-schools learner lists open faster, page after page.",
      "The Division Summary attendance figures load in about half the time.",
      "The Super Admin dashboard and IP learner counts now refresh every 15 minutes, or at once when a learner is added, archived or imported.",
    ],
  },
  {
    version: "2.87.0",
    date: "2026-11-25",
    title: "Page numbers on every list, and a quicker search box",
    announce: true,
    fixes: [
      "Every list now shows page numbers, such as Previous 1 2 3 … 9 Next, so you can jump straight to a page instead of clicking Next again and again.",
      "The error log, Transfers and pending teacher requests now have pages too, so nothing is cut off at the bottom.",
      "On Transfers, Select all ticks only the people on the page you are looking at.",
      "The search box now sits next to the bell. Press Ctrl+K (⌘K on a Mac) to jump to it from anywhere.",
      "Press Ctrl+S (⌘S on a Mac) to save the form you are working on.",
      "Headings wrap more evenly, and a few slanted labels are now plain text.",
    ],
  },
  {
    version: "2.86.3",
    date: "2026-11-25",
    title: "Stat card numbers are easier to read",
    announce: true,
    fixes: [
      "Big numbers on stat cards always show commas, such as 5,695 instead of 5695.",
      "Stat card numbers count up when the card comes into view, one card after another, instead of sitting at 0 while the page loads.",
      "Stat card numbers count up again each time you refresh the page.",
    ],
  },
  {
    version: "2.86.2",
    date: "2026-11-25",
    title: "Pages fit better on phones and in pop-ups",
    announce: true,
    fixes: [
      "Long school names no longer spill past the edge of the transfer pop-up, or any other pop-up.",
      "On phones, the Transfers page heading, school picker and Send, Outgoing, Incoming and History tabs now fit on screen.",
      "The Assistant button no longer covers the next-page arrow at the bottom of tables.",
      "Chat messages no longer break short words in two, and the chat filter buttons wrap instead of hiding Unread.",
      "Full compliance shows the date tracking began as a readable date, such as Nov 25, 2026.",
      "On phones, the Got it button in the School Head reminder pop-up stays in reach at the bottom.",
    ],
  },
  {
    version: "2.86.1",
    date: "2026-11-24",
    title: "Switching light and dark mode stays smooth every time",
    announce: true,
    fixes: [
      "Switching between light and dark mode again and again no longer stalls halfway and jumps to the end. Every switch now plays as smoothly as the first one.",
    ],
  },
  {
    version: "2.86.0",
    date: "2026-11-24",
    title: "The side menu shows what is waiting for you",
    announce: true,
    fixes: [
      {
        text: "Support Inbox in the side menu shows how many support tickets and chat questions are waiting for an answer. It updates every 30 seconds.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "When any Super Admin opens or answers a chat, it counts as read for the whole team: the unread dot, the menu number and every admin's bell alert for it clear together.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Support in the side menu shows how many support requests from your districts are waiting. It updates every 30 seconds.",
        roles: ["DISTRICT_ADMIN"],
      },
      {
        text: "The side menu shows numbers for what needs you: incoming transfers on Transfer, section-move requests on Learners, and teachers, ARAL tutors and records needing attention under Monitoring.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "ARAL Profiling in the side menu shows how many of your ARAL learners still have no profile.",
        roles: ["TEACHER"],
      },
    ],
  },
  {
    version: "2.85.0",
    date: "2026-11-24",
    title: "Chat works like a messenger app",
    announce: true,
    fixes: [
      "Chat messages now arrive as they are sent, and you can see who is typing and who is active now.",
      "React to any message with an emoji. Hover a message, or press and hold it on a phone, then pick a reaction. Tap a reaction to add or remove yours.",
      "Reply to a specific message: the reply shows a quote, and tapping the quote jumps to the original.",
      "Edit your message within 15 minutes, or delete it. A deleted message shows \"Message removed\" for everyone.",
      "\"Seen by\" under your latest message shows who has read it.",
      "The message box grows as you type. Enter sends, Shift+Enter starts a new line, and there is an emoji button.",
      "When you scroll up to read older messages, new ones no longer pull you down. A \"Jump to latest\" button shows how many arrived.",
      {
        text: "Support Inbox shows the last message of each conversation, a green dot for members who are active now, and the unread count in the browser tab. The list refreshes every 10 seconds.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Super Admins are not shown as active or typing to teachers and School Heads, and do not appear in \"Seen by\". A Super Admin can delete any message; each such delete is recorded in the audit log.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.84.1",
    date: "2026-11-24",
    title: "Smoother light and dark switching",
    announce: true,
    fixes: [
      "Switching between light and dark mode is smoother, even when you switch quickly. The background stays still for a few seconds after you switch, and the cards look a little flatter for that moment.",
      "Clicking the light/dark switch again while it is still changing now switches back at once.",
    ],
  },
  {
    version: "2.84.0",
    date: "2026-11-24",
    title: "Full compliance: see which schools keep their records complete",
    announce: true,
    fixes: [
      {
        text: "Division Summary has a new Full compliance page. It shows how many schools have complete, up-to-date records with no discrepancies, ranks districts by their share of compliant schools, lists schools that recently became or stopped being compliant, and shows the longest streaks. Open any school in the list to see its last 90 days of changes, or export the whole list.",
        roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
      "Every night at 00:05, LITRACK checks each school's records. Schools that stay complete, up to date and free of discrepancies for 30 days in a row are listed for recognition by the division and district offices.",
    ],
  },
  {
    version: "2.83.0",
    date: "2026-11-24",
    title: "Division Transfers, an ARAL-only home for volunteers, livelier numbers",
    announce: true,
    fixes: [
      {
        text: "Transfers now sits under Management. Pick the school a person is moving from, then send its learners, teachers or ARAL volunteers to another school. The old Learner Transfers page opens Transfers.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Non-DepEd ARAL Volunteers get a home made for ARAL: the menu and dashboard show only your ARAL grades, learners, attendance, reading levels and profiles. No advisory, MOSY or BOSY.",
        roles: ["TEACHER"],
      },
      {
        text: "On Learners, Active Learners and Removed Learners are now tabs, and the Learner Profiling button is gone. ARAL Profiling in the menu still opens it.",
        roles: ["TEACHER"],
      },
      "The numbers on summary cards count up from zero the first time you open a page after signing in.",
      "Switching between light and dark mode now spreads with a soft, wavy edge that looks different every time, and it runs smoothly even when you switch quickly.",
      "The magnifying glass in the top search box shows at the top of the page again, not only after you scroll.",
    ],
  },
  {
    version: "2.82.0",
    date: "2026-11-23",
    title: "Transfers between schools, ARAL Tutor is back, Friday is locked",
    announce: true,
    fixes: [
      {
        text: "ARAL Teacher is called ARAL Tutor again on every page, list and export, and Non-DepEd ARAL Teacher is Non-DepEd ARAL Volunteer again. Old links still work.",
        roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
      {
        text: "In Weekly Attendance, Friday is locked. A mark saved on a Friday before still shows, but Friday marks can no longer be added or changed. Attendance rates still count Monday to Friday.",
        roles: ["TEACHER", "SCHOOL_HEAD"],
      },
      {
        text: "Discrepancies now lists ARAL weeks with only 1 attendance day. Each finished week needs at least 2 days; each row names the week, the grade and the tutor.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "A new Transfer page under Management sends learners, teachers and ARAL volunteers to another school in your division. Pick one person or many. Nobody moves until the other school accepts, and an unanswered transfer cancels itself after 30 days.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "When another school sends people to yours, you get a notice and the dashboard shows Incoming transfers to review. Accept them (you choose each learner's grade and section) or decline them with a note.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "When a teacher moves to another school, their advisory section stays behind without an adviser, and their ARAL learners go to each learner's own section adviser.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "If your School Head transfers you to another school and it accepts, the bell tells you. Next time you sign in, choose your new school.",
        roles: ["TEACHER"],
      },
      {
        text: "Transfers now has a school picker: answer transfers between your schools, or send people for a school, as its School Head would.",
        roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
    ],
  },
  {
    version: "2.81.0",
    date: "2026-11-23",
    title: "Needs your attention shows every time you sign in",
    announce: false,
    fixes: [
      {
        text: "The Needs your attention pop-up, with the teachers who have not finished their tasks and the records to check, now shows once every time you sign in, not just once a day. It stays closed for the rest of that sign-in.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "This update only changes the School Head dashboard. Nothing on your pages changed.",
        roles: ["TEACHER", "SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
    ],
  },
  {
    version: "2.80.0",
    date: "2026-11-23",
    title: "One Filters button on every list, and buttons that line up",
    announce: true,
    fixes: [
      {
        text: "Pages with more than one filter now keep them behind one Filters button beside the search box. The button shows how many filters are on, and Clear filters turns them all off.",
        roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
      {
        text: "Search boxes keep a sensible width: full width on a phone, never too narrow or too wide on a computer.",
        roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
      {
        text: "Buttons, search boxes and dropdowns in a row are now all the same height, so toolbars line up.",
        roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
      {
        text: "Page number buttons are now even squares with the number centred.",
        roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
    ],
  },
  {
    version: "2.79.1",
    date: "2026-11-23",
    title: "ARAL Profiling uses the advisory filter",
    announce: false,
    fixes: [
      {
        text: "ARAL Profiling now has the same purple advisory filter as Learners, opening on All advisories, with each grade as a heading over its sections like Kinder - A. It replaces the plain section filter.",
        roles: ["TEACHER"],
      },
      {
        text: "This update only changes a teacher page. Nothing on your pages changed.",
        roles: ["SUPER_ADMIN", "SCHOOL_HEAD", "DISTRICT_ADMIN"],
      },
    ],
  },
  {
    version: "2.79.0",
    date: "2026-11-23",
    title: "Weekly Attendance for all your grades at once, and pickers beside the search box",
    announce: false,
    fixes: [
      {
        text: "Page Test Lab can now open an approved teacher and a Non-DepEd ARAL Volunteer who have not finished profiling yet, so the first-time profiling wizard can be checked as a new account sees it.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "The Page Test Lab checklist now lists every District Admin page, the first sign-in password page, and the waiting-for-approval page, each opening in the right demo account.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Each demo account in Page Test Lab now says in one line who it is, grouped into working accounts and accounts still signing up.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "If you advise more than one section, the advisory picker on Learners and End-of-Term Reports now sits right beside the search box, in purple, instead of in the page banner. Learners still opens on All advisories.",
        roles: ["TEACHER"],
      },
      {
        text: "If you handle ARAL learners in more than one grade, Weekly Attendance now opens on All grades: every learner in one list, saved in one go. Pick an advisory from the purple filter to see just that section.",
        roles: ["TEACHER"],
      },
      {
        text: "Every advisory filter now lists each grade as a heading with its sections under it, like Kinder - A and Kinder - B. MOSY and BOSY Reports use this same purple advisory filter in place of their grade and section filter.",
        roles: ["TEACHER"],
      },
      {
        text: "The grade picker on Monthly Reading Level is now purple too, and on a phone it no longer hides inside the Filter button.",
        roles: ["TEACHER"],
      },
      {
        text: "This update only changes the practice school used for training. Nothing on your pages changed.",
        roles: ["SCHOOL_HEAD", "DISTRICT_ADMIN"],
      },
    ],
  },
  {
    version: "2.78.0",
    date: "2026-11-21",
    title: "Rate limits you can change, and a rounder Assistant button",
    announce: false,
    fixes: [
      { text: "Developer Controls → Rate limits now lets you change how many attempts each limit allows and over how many minutes, and put any limit, or all of them, back to its default.", roles: ["SUPER_ADMIN"] },
      "The purple Assistant button is now the same full-size circle on every screen, with a larger robot icon. On wide screens it was smaller than intended.",
    ],
  },
  {
    version: "2.77.0",
    date: "2026-11-20",
    title: "Updates arrive quietly, and new teacher filters",
    announce: false,
    fixes: [
      "When LITRACK is updated, an open page now loads the new version by itself while you are away or not typing, so you no longer have to reload.",
      "LITRACK never reloads a page that has unsaved changes on it.",
      "Moving to another page after an update no longer shows an \"LITRACK was updated\" message.",
      "The Teachers pages for the division, the district and the School Head can now be filtered by teacher type: ARAL tutors, not ARAL tutors, DepEd teachers, DepEd ARAL tutors, Non-DepEd ARAL volunteers, or designation not answered.",
      "The same pages can be filtered by advisory: one advisory, multi-advisory, floating, has an advisory section, or no advisory section.",
      "The division and district Teachers pages can also be filtered by account status, such as waiting for approval or profile not finished.",
    ],
  },
  {
    version: "2.76.2",
    date: "2026-11-20",
    title: "Banner and card touch-ups on phones",
    announce: false,
    fixes: [
      "On phones, banner titles such as \"Division Summary\" no longer run into the picture.",
      "Large counts, such as a six-digit learner total, no longer split across two lines on dashboard cards.",
      "The school count line on the greeting banner wraps beside the picture instead of covering it.",
      "The Reading Level panel title on the teacher dashboard shows in full on phones.",
    ],
  },
  {
    version: "2.76.1",
    date: "2026-11-20",
    title: "Fewer failed saves",
    announce: false,
    fixes: [
      "Saving attendance, reading levels and MOSY decisions no longer fails now and then with a general error.",
      "On phones, the Attendance and Reading panels on the teacher dashboard show their full titles.",
    ],
  },
  {
    version: "2.76.0",
    date: "2026-11-20",
    title: "Smoother pages on phones",
    announce: true,
    fixes: [
      "Pages no longer fail to load with a \"something went wrong\" error after a slow or cancelled page change.",
      "Saving your profile with a section another teacher already advises now says so, instead of showing a general error.",
      "On phones, page banners show their full title and description beside the picture, without covering it.",
      "The School Head greeting banner on phones no longer shows a white box over the picture.",
      "The welcome animation plays once when you sign in, not again each time you reload.",
      "Summary cards on phones keep their numbers and labels readable in narrow spaces.",
      "Switches and list rows are easier to tap on phones.",
      "The admin Audit Log and Error Log are easier to read on phones, and the Audit Log now loads in pages.",
      "The app loads fewer pages in the background, so phones on slow data stay quicker.",
    ],
  },
  {
    version: "2.75.0",
    date: "2026-11-20",
    title: "Rate limits page for developers",
    announce: false,
    fixes: [
      "Developer Controls has a new Rate Limits page. It lists every limit on repeated attempts, starting with the ones shared by everyone on the same network.",
      "The page can pause every rate limit while a large group signs up from one network, and turn them back on, without a new release.",
    ],
  },
  {
    version: "2.74.2",
    date: "2026-11-19",
    title: "Sign-in protection is back on",
    announce: false,
    fixes: [
      "Limits on repeated sign-in and account-creation attempts are back on, to protect accounts from password guessing.",
    ],
  },
  {
    version: "2.74.1",
    date: "2026-11-19",
    title: "Many accounts from one network",
    announce: false,
    fixes: [
      "Many people on the same Wi-Fi or school network can now create accounts and sign in at the same time without being told to wait.",
    ],
  },
  {
    version: "2.74.0",
    date: "2026-11-18",
    title: "Automatic teacher approval for a set time",
    announce: false,
    fixes: [
      "The Database console can now turn on automatic teacher approval between a start and an end time. Teachers who create an account in that time are approved into the school they pick, with no School Head approval.",
      "A teacher approved this way sees \"Account created and approved\", goes back to the sign-in page, and signs in to set up their profile.",
    ],
  },
  {
    version: "2.73.2",
    date: "2026-11-18",
    title: "The sign-in video on phones",
    announce: false,
    fixes: [
      "On phones and tablets, the sign-in video now sits in a bar above the sign-in card. It stays closed until you tap \"Open to play the LITRACK ad\".",
      "On phones, the sign-in video now plays with sound, at full volume.",
    ],
  },
  {
    version: "2.73.1",
    date: "2026-11-17",
    title: "A calmer video on the sign-in page",
    announce: false,
    fixes: [
      "The sign-in video no longer starts on its own. It waits behind a \"Click to play\" button, so it does not distract you while you sign in.",
      "The video is smaller and grows when you point at it. It pauses when you move away and carries on when you come back.",
      "The video's full screen button now works in browsers that block full screen, by filling the window instead.",
    ],
  },
  {
    version: "2.73.0",
    date: "2026-11-17",
    title: "Three short videos on the sign-in page",
    announce: false,
    fixes: [
      "The sign-in page now plays three short LITRACK videos in random order, one after another, and each one plays before any repeats.",
      "On a computer the videos start on their own, very quietly. They get louder the first time you point at the video, and you can still mute them or change the volume.",
    ],
  },
  {
    version: "2.72.1",
    date: "2026-11-17",
    title: "Easier-to-tap section controls",
    announce: false,
    fixes: [
      { text: "On a phone, the arrow that shows a section's controls on the Grade and Section page is bigger and easier to tap.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "Buttons on the sign-in page and the Grade and Section page now behave the same as every other button in LITRACK.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.72.0",
    date: "2026-11-16",
    title: "A blue, tidier sign-in page",
    announce: false,
    fixes: [
      { text: "The sign-in page is blue to match the LITRACK video, including the Teachers / School Head choice and the Sign in button.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "On a computer the LITRACK title now starts level with the top of the Sign In card, and the video sits right under the tagline.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "While the video is getting ready, a loading spinner holds its place, so the space is never empty while you type or sign in.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "If you close the sign-in video, it comes back the next time the page loads.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.71.2",
    date: "2026-11-16",
    title: "Sign-in page touch-ups",
    announce: false,
    fixes: [
      { text: "On a computer the sign-in video now ends level with the bottom of the Sign In card.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "The school picture behind the sign-in page is slightly dimmer, so the frosted Sign In card stands out.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.71.1",
    date: "2026-11-16",
    title: "The sign-in video now shows on laptop screens",
    announce: false,
    fixes: [
      { text: "On laptop screens (such as 1366×768) the sign-in video did not appear because there was no room under the title. The logos and title are now a little smaller on short screens, so the video fits.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.71.0",
    date: "2026-11-16",
    title: "A proper video player on the sign-in page, on phones too",
    announce: false,
    fixes: [
      { text: "The sign-in video is now a normal video player: a play button in the middle, and a timeline, volume (click the speaker to mute), full screen and a close button when you point at or tap the video.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "On a computer the video sits under the title and lines up with the bottom of the Privacy Policy line. On phones and tablets it appears under the sign-in card. It still never plays by itself or shows while you are typing or signing in.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.70.0",
    date: "2026-11-16",
    title: "One LITRACK video under the sign-in title",
    announce: false,
    fixes: [
      { text: "On a computer, the sign-in page shows one LITRACK video under the title instead of a corner box. It plays all three stories in a loop once you press play, and it never plays by itself or shows while you are typing or signing in.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.69.1",
    date: "2026-11-16",
    title: "Easier-to-read links on the sign-in page",
    announce: false,
    fixes: [
      { text: "The Terms and Conditions and Privacy Policy links under the sign-in card now sit on a light background, so they are easy to read over the picture.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.69.0",
    date: "2026-11-16",
    title: "Privacy Policy, Terms and Conditions, and LITRACK videos on the sign-in page",
    announce: false,
    fixes: [
      { text: "The sign-in page now links to the Privacy Policy and the Terms and Conditions. You can read both without signing in.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "On a computer, short videos about LITRACK appear in the bottom-left corner of the sign-in page once the page has finished loading. They never play by themselves, never show while you are typing or signing in, and you can close them.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.68.0",
    date: "2026-11-16",
    title: "Learners, Teachers and IP Learners for district admins",
    announce: true,
    fixes: [
      { text: "The Schools group is now Management, with three new pages: Learners, Teachers and IP Learners. Each shows only the schools in your districts, with filters by school, grade and section.", roles: ["DISTRICT_ADMIN"] },
      { text: "The side menu is shorter: Dashboard at the top, then Management, Monitoring and Operations. Settings moved to your account menu (your name or picture).", roles: ["DISTRICT_ADMIN"] },
      { text: "District Summary is back to the same card layout as the Division Summary. Each summary still covers only your schools, Overall or By school.", roles: ["DISTRICT_ADMIN"] },
      { text: "District admins now have read-only Learners, Teachers and IP Learners pages for their own schools, under a Management group. Division pages are unchanged.", roles: ["SUPER_ADMIN"] },
      { text: "Your district office can now see your school's learner, teacher and IP learner lists. They cannot change anything; what you enter stays the same.", roles: ["TEACHER", "SCHOOL_HEAD"] },
    ],
  },
  {
    version: "2.67.0",
    date: "2026-11-16",
    title: "One District Summary, organized by topic",
    announce: true,
    fixes: [
      { text: "The side menu has one District Summary entry under Monitoring, in place of a row for every summary.", roles: ["DISTRICT_ADMIN"] },
      { text: "District Summary groups its summaries by topic: Follow-up (non-compliance), Learners, ARAL program and Teachers. Each one still covers only the schools in your districts, and each still exports.", roles: ["DISTRICT_ADMIN"] },
      { text: "Summaries show figures Overall or By school. \"By district\" is gone, and the District filter only appears if you have more than one district.", roles: ["DISTRICT_ADMIN"] },
      { text: "District admins now have one District Summary page for their own schools, grouped by topic, Overall or By school. Division Summary is unchanged.", roles: ["SUPER_ADMIN"] },
      { text: "Your district office's summary of your school's figures is now one page, grouped by topic. Nothing changes in what you enter.", roles: ["TEACHER", "SCHOOL_HEAD"] },
    ],
  },
  {
    version: "2.66.0",
    date: "2026-11-15",
    title: "A School menu, and grades and sections you can manage in one place",
    announce: true,
    fixes: [
      { text: "The side menu has one School group: Overview (your school's details), School Year, Grade and Section, End-of-Term Subjects, ARAL Program and Kindergarten Checklist. School Setup and Programs are gone; nothing was removed, only moved.", roles: ["SCHOOL_HEAD"] },
      { text: "Grade and Section is now a full management page. Open any section to see its adviser, teachers and learners, change the adviser, and move learners to another section of the same grade.", roles: ["SCHOOL_HEAD"] },
      { text: "The adviser picker shows only teachers who can advise, and says who already has a full advisory.", roles: ["SCHOOL_HEAD"] },
      { text: "If your School Head changes your advisory section or moves learners between sections, your class list updates the same way it always has.", roles: ["TEACHER"] },
      { text: "The School Head menu now has a School group (Overview, School Year, Grade and Section, End-of-Term Subjects, ARAL Program, Kindergarten Checklist) in place of School Setup and Programs. Grade and Section lets a School Head set section advisers and move learners between sections. When you view a school, these pages are read-only.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.65.0",
    date: "2026-11-15",
    title: "Monitoring for School Heads, and autosave that keeps your entries",
    announce: true,
    fixes: [
      { text: "A new Monitoring section in the side menu. Non-compliance lists the teachers who have not finished MOSY, reading levels, attendance, ARAL profiling or end-of-term reports, and you can export the list to Excel.", roles: ["SCHOOL_HEAD"] },
      { text: "ARAL Monitoring shows only ARAL teachers who are behind on weekly attendance, the monthly reading level or ARAL profiling.", roles: ["SCHOOL_HEAD"] },
      { text: "Discrepancies lists learners with no adviser or section, ARAL learners with no active ARAL teacher, enrollments that do not match, and sections without an adviser, with how to fix each.", roles: ["SCHOOL_HEAD"] },
      { text: "Your dashboard's Needs your attention panel now counts the teachers with pending tasks and the discrepancies. Click a row to see who. Once a day, a pop-up shows the same summary when you sign in.", roles: ["SCHOOL_HEAD"] },
      { text: "Weekly attendance, monthly reading levels and end-of-term grades now save automatically a few seconds after you stop typing. A line above the table says whether your changes are saved.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "If your internet drops, the page reloads after an update, or your device freezes, the entries you had not saved yet are kept on this device and come back when you open the page again. A newer value saved elsewhere always wins.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "School Heads have a new Monitoring section (Non-compliance, ARAL Monitoring, Discrepancies) and a daily summary pop-up. Teachers' attendance, reading level and end-of-term grids now autosave and keep unsaved entries on the device. The Test Lab checklist lists the new pages.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.64.0",
    date: "2026-11-14",
    title: "ARAL learners follow their adviser, and two weeks to finish records",
    announce: true,
    fixes: [
      { text: "When you deactivate a teacher, the ARAL learners they tutor move to each learner's adviser, and the adviser is notified. A learner with no active adviser stays as it is, and the message tells you how many to assign by hand.", roles: ["SCHOOL_HEAD"] },
      { text: "A week of ARAL attendance now stays open for 14 days after it ends, not 7.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "A month's reading levels now stay open for 14 days after the month ends, not 7.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "If a School Head deactivates an ARAL teacher, their ARAL learners who are in your class come to you. You get a notification when that happens.", roles: ["TEACHER"] },
      { text: "Weekly attendance and monthly reading levels now lock 14 days after the period ends, not 7. Unlock grants work as before.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.63.0",
    date: "2026-11-14",
    title: "A simpler Reports page",
    announce: true,
    fixes: [
      { text: "Reports is one page of five reports: Attendance, Monthly Reading Level, End of Term Grades, Class Roster and Class Summary. Each has one Export button where you pick the period and the format, then Download.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "Removed what did nothing or repeated itself: the tabs, Quick Generate, Report Settings, Custom Report, Report Tips and View Guide. Class Roster now has its own card.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "Grade and Section filters appear only when you have more than one to choose from, and the page says which classes every report will cover.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "Each report shows when you last downloaded it. Recent downloads shows the period of each file, and Download again uses the same format as the first time.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "The reading level report is now named Monthly Reading Level, in the page and in the file. Teacher Summary is now Class Summary: it ends with a Total row when it covers more than one class, and a teacher no longer sees empty rows for sections that are not theirs. Its classes are listed Kinder first, then by grade. In the Excel file, each reading level sheet is named by its month. Class Roster shows Female and Male instead of capital letters.", roles: ["TEACHER", "SCHOOL_HEAD"] },
      { text: "This update changes the Reports page of Teachers and School Heads. Nothing on your pages changed.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.62.0",
    date: "2026-11-13",
    title: "A fuller demo school and a demo district for Test Lab",
    announce: false,
    fixes: [
      { text: "The demo school now has named learners and one teacher of each kind: single-advisory, multi-advisory, floating, and Non-DepEd ARAL Volunteer. Click Prepare test data in Test Lab to update it.", roles: ["SUPER_ADMIN"] },
      { text: "Test Lab has a demo District Admin. Open as Demo District Admin shows the district portal with the demo school only, so recordings never show a real district. Click Prepare test data first.", roles: ["SUPER_ADMIN"] },
      { text: "This update only changes the practice school used for training. Nothing on your pages changed.", roles: ["TEACHER", "SCHOOL_HEAD", "DISTRICT_ADMIN"] },
    ],
  },
  {
    version: "2.61.2",
    date: "2026-11-13",
    title: "Attendance only for days that have happened",
    announce: true,
    fixes: [
      { text: "Weekly attendance can be marked for today and earlier days only. Days that have not come yet show as Not yet and open on the day itself.", roles: ["TEACHER"] },
      { text: "Teachers can no longer mark attendance ahead of time, so attendance figures count only days that have happened.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.61.1",
    date: "2026-11-13",
    title: "Behind-the-scenes fix for the 2.61.0 update",
    announce: false,
    fixes: [
      { text: "The font used by the opening animation now ships with LITRACK, so installing an update no longer depends on downloading it.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.61.0",
    date: "2026-11-13",
    title: "Profile photos are back, and quieter chat",
    announce: true,
    fixes: [
      { text: "You can upload a profile photo again. Photos added before 8 November need to be uploaded once more.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "An open chat checks for new messages less often while nobody is writing, which saves mobile data. It speeds up again as soon as a message arrives.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "Announcement dates now follow the Philippine day, so a post made early in the morning no longer shows yesterday's date.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "The Audit log and Error log show times in Philippine time instead of UTC.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "Opening a school from Schools slides its page in from the right, and All schools slides the list back in from the left.", roles: ["SUPER_ADMIN"] },
      { text: "Repeated wrong sign-ins are now limited across the whole system, not separately on each server.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.60.0",
    date: "2026-11-13",
    title: "A tidier, faster look",
    announce: true,
    fixes: [
      { text: "On a phone, cards and icon tiles are now solid instead of frosted, so pages scroll more smoothly.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "Colours, shadows and animations now follow one shared set, so the look is the same on every page, in light and dark mode.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "Opening a learner from Learners slides their page in from the right, and Back to learners slides the list back in from the left, like the summaries.", roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.59.0",
    date: "2026-11-13",
    title: "Summaries slide like the sign-in steps",
    announce: true,
    fixes: [
      { text: "Opening a summary slides it in from the right, and Back to summaries slides the list back in from the left, like the sign-in steps.", roles: ["SUPER_ADMIN"] },
      { text: "A table that briefly failed to show while a page refreshed now shows normally.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.58.0",
    date: "2026-11-13",
    title: "Frosted icon tiles and a simpler way back",
    announce: true,
    fixes: [
      { text: "Icons in cards, panels and dialogs now sit in the same frosted glass tile as the dashboard figures.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "On a phone, the sun icon beside Dark mode in your account menu now lines up with the other icons.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "Each Division Summary page has a Back to summaries button instead of the long row of tabs, and the summary cards are frosted glass.", roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.57.0",
    date: "2026-11-13",
    title: "IP Learners gets its own page",
    announce: true,
    fixes: [
      { text: "Everything about IP learners is now on one page: Management, then IP Learners. It shows how many there are, their groups, grades, districts and schools, and the list of IP learners.", roles: ["SUPER_ADMIN"] },
      { text: "On IP Learners, picking a district or a school narrows every figure, chart and list on the page.", roles: ["SUPER_ADMIN"] },
      { text: "The dashboard now shows learners per teacher, schools that have learners but no active teacher, learners by grade, and the schools with the most learners per teacher.", roles: ["SUPER_ADMIN"] },
      { text: "The Learners page no longer shows IP figures, and shows the largest grade instead.", roles: ["SUPER_ADMIN"] },
      { text: "Nothing changes on your pages in this update.", roles: ["TEACHER", "SCHOOL_HEAD"] },
    ],
  },
  {
    version: "2.56.0",
    date: "2026-11-13",
    title: "Deleted Records: tabs, page numbers and easier search",
    announce: true,
    fixes: [
      { text: "Deleted Records now has a Learners tab and a Teachers tab, each with its own count.", roles: ["SUPER_ADMIN"] },
      { text: "Deleted lists have page numbers, and you can show 25, 50 or 100 rows per page. This includes the district Deleted learners page.", roles: ["SUPER_ADMIN"] },
      { text: "Searching a deleted name now finds it in any word order, so \"Cruz, Ruby\" finds Ruby Dela Cruz.", roles: ["SUPER_ADMIN"] },
      { text: "The deleted teachers list fits the screen without hiding the Restore and Delete buttons, and the tabs fit on a phone.", roles: ["SUPER_ADMIN"] },
      { text: "Nothing changes on your pages in this update.", roles: ["TEACHER", "SCHOOL_HEAD"] },
    ],
  },
  {
    version: "2.55.0",
    date: "2026-11-12",
    title: "Deleted Records in one place, a calmer theme switch",
    announce: true,
    fixes: [
      { text: "Deleted teachers and deleted learners are now together on one page: Monitoring, then Deleted Records. It replaces Archived Records and Deleted learners in the menu.", roles: ["SUPER_ADMIN"] },
      { text: "On Deleted Records, one School and Search filter narrows both lists, and each learner shows their district, grade and section, and when they were removed and deleted.", roles: ["SUPER_ADMIN"] },
      { text: "Developer Admins can restore or permanently delete a learner right from the Deleted learners list.", roles: ["SUPER_ADMIN"] },
      "The light and dark mode circle still starts slowly, but no longer rushes at the end: it keeps a steady speed all the way to the corner.",
    ],
  },
  {
    version: "2.54.0",
    date: "2026-11-12",
    title: "MOSY and BOSY in the Division Summary",
    announce: true,
    fixes: [
      { text: "Division Summary has a new MOSY tab: how many ARAL learners stay or moved out, and why they moved out (NLPA included), per grade level.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "Division Summary has a new BOSY tab: ARAL learners by their beginning of school year reading level, per grade level.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "Both tabs export to PDF and Excel with one row per school, counts first.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
      "The MOSY decisions and BOSY reading levels you record now show in the division office's summary, counted the same way as the MOSY Report and BOSY Report pages.",
    ],
  },
  {
    version: "2.53.0",
    date: "2026-11-12",
    title: "Smoother on phones, matching learner totals, clearer ARAL teacher exports",
    announce: true,
    fixes: [
      "Every card, menu row, tab and link now answers a tap with the same soft ripple as the sign-in button, starting where you touched.",
      "On phones and tablets, a tap no longer leaves a card lifted or a row highlighted, and pages scroll more smoothly.",
      "Switching between light and dark mode now starts slower and keeps speeding up to the far corner.",
      "The Learners total now leaves out removed learners, so it matches Enrolled this school year.",
      { text: "Division Summary now opens By school, and By school comes first in Show figures.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
      { text: "The ARAL teachers PDF shows one total per grade level. The Excel file has four sheets: Overall, Total per grade level, DepEd and Non-DepEd.", roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"] },
      "Every PDF report page now ends with \"Generated by LITRACK System\" at the bottom left.",
    ],
  },
  {
    version: "2.52.0",
    date: "2026-11-12",
    title: "School years set by the division, promotion and enrollment from last year",
    announce: true,
    fixes: [
      { text: "You now create school years for every school and set the months each year is active. Schools can make changes only inside those months.", roles: ["SUPER_ADMIN"] },
      { text: "School years are now set by the Division. You can still adjust the start and end months of your own school's years.", roles: ["SCHOOL_HEAD"] },
      "When no school year is active, LITRACK is read-only. A \"No active school year\" badge at the top tells you why.",
      { text: "In the last month of the school year, \"Promote learners\" lets you mark each learner in your advisory Promoted or Retained.", roles: ["TEACHER"] },
      { text: "\"Enroll learner\" now opens on the list of learners promoted into your grade, so you can enroll them in one go. \"New learner\" is the second tab. If you advise more than one section, you pick which one first.", roles: ["TEACHER"] },
      "Removing a learner now asks why: No longer participating (NLPA), transferred out, dropped out, duplicate, or another reason with a note.",
      "NLPA is now a move-out reason in the MOSY report.",
      { text: "You can open and edit a learner's profile from the admin learner list.", roles: ["SUPER_ADMIN"] },
      "Emptying a learner's middle name and saving now clears it. Before, the old middle name came back.",
      "Switching between light and dark mode now spreads the new look from the button in one smooth circle, and the icon turns from sun to moon.",
      "On phones and tablets, you can switch dark mode from your profile menu.",
      "Attendance percentages on the dashboard now count only the days attendance was recorded. Days nobody marked no longer pull the present rate down.",
      { text: "Your dashboard is cleaner: the tip cards and extra lines are gone, and the attendance and reading charts fill their panels.", roles: ["TEACHER"] },
    ],
  },
  {
    version: "2.51.1",
    date: "2026-11-12",
    title: "ARAL learners export shows counts only",
    announce: true,
    fixes: [
      "The ARAL learners summary export (Excel and PDF) now lists only the number of learners per grade. The percentage columns are gone.",
    ],
  },
  {
    version: "2.51.0",
    date: "2026-11-10",
    title: "A new glass look for every dashboard",
    announce: true,
    fixes: [
      "Dashboards now have a see-through glass look, with a soft light behind the cards.",
      { text: "The IP learners by group chart is a cleaner pie with a legend underneath. Point at a slice to see its count.", roles: ["SUPER_ADMIN", "SCHOOL_HEAD"] },
    ],
  },
  {
    version: "2.50.2",
    date: "2026-11-10",
    title: "Buttons no longer keep loading until you refresh",
    announce: true,
    fixes: [
      "A button that kept spinning until you refreshed the page now finishes. If the connection drops for a moment, LITRACK quietly tries again for you.",
      "If the connection stays down, you now see a message saying so instead of an endless spinner, and your next click works.",
    ],
  },
  {
    version: "2.50.1",
    date: "2026-11-10",
    title: "Lists on phones show full names again",
    announce: true,
    fixes: [
      "On a phone, lists of learners, teachers and School Heads no longer squeeze names down to a few letters. Tap the arrow on a row to see its details and actions.",
      "Section rename and remove controls on the School Setup page now open from each section's arrow on a phone.",
      { text: "School Head accounts that showed no name in the list now show their account name.", roles: ["SUPER_ADMIN"] },
      { text: "The Support inbox fits a phone screen, so message times and unread counts show again.", roles: ["SUPER_ADMIN"] },
      { text: "\"Edit role\" on the Teachers page now looks like a button.", roles: ["SCHOOL_HEAD"] },
    ],
  },
  {
    version: "2.50.0",
    date: "2026-11-10",
    title: "A calendar in the top bar and a smoother side menu",
    announce: true,
    fixes: [
      "Click today's date in the top bar to open a calendar. You can page through the months.",
      "The calendar on your dashboard now shows the whole month, and you can move to earlier or later months.",
      "Both calendars use the same see-through glass look as the rest of LITRACK.",
      "Summary card titles now stay on one line. Hover a cut-off title to read it in full.",
      "Opening and closing the side menu is smoother.",
    ],
  },
  {
    version: "2.49.0",
    date: "2026-11-10",
    title: "A floating glass side menu and cleaner summary cards",
    announce: true,
    fixes: [
      "The side menu now floats as a rounded glass panel beside the page, like the top bar.",
      "The highlight on the page you are on is easier to see, and your name at the bottom of the side menu matches the glass look.",
      "Every summary card across LITRACK now looks the same: a clear glass icon box and no background drawings.",
      "The counts on a school's details page now use the same summary cards as everywhere else.",
      "While a page loads, the gray placeholder blocks and the book animation are see-through glass instead of a white cover.",
    ],
  },
  {
    version: "2.48.1",
    date: "2026-11-10",
    title: "The floating top bar lines up with your page",
    announce: true,
    fixes: [
      "When you scroll, the floating top bar now lines up with the cards and tables below it instead of sticking out past them on each side.",
    ],
  },
  {
    version: "2.48.0",
    date: "2026-11-10",
    title: "A lighter, glassier look and tables that fit your screen",
    announce: true,
    fixes: [
      "Every page now has a soft, moving light background. The side menu, the top bar and the cards are see-through frosted glass, so the background shows gently through them.",
      "The top bar is clear at the top of the page. When you scroll, it floats as a rounded glass bar so the page slides softly behind it.",
      "In the side menu, the highlight now slides smoothly to the page you pick.",
      "Tables fit your screen. On a phone, each learner, teacher or school shows as its own easy-to-read card instead of a table you have to scroll sideways, and wide rosters no longer spill out of their box on a computer.",
      "The summary cards at the top of each page now look the same everywhere, and page banners no longer cover their titles on tablets and phones.",
      "The banner picture on your dashboard is sharp again instead of blurry, and the white haze over it is gone.",
      "On a phone, the menu is easier to read and its close button no longer sits on top of your school name.",
      "The search box in the top bar is shorter and matches the glass look.",
    ],
  },
  {
    version: "2.47.3",
    date: "2026-11-10",
    title: "Teacher pages open faster",
    announce: false,
    fixes: [
      "Your dashboard, Learners list and ARAL Program list open faster. Each one used to wait for one piece of information before asking for the next; now they ask at the same time.",
    ],
  },
  {
    version: "2.47.2",
    date: "2026-11-09",
    title: "New ARAL learner message fits on screen",
    announce: true,
    fixes: [
      "When you are assigned many ARAL learners, the message no longer runs off the screen. Learners from the same person are listed under one line, and the list scrolls so Dismiss and Open ARAL roster stay in view.",
    ],
  },
  {
    version: "2.47.1",
    date: "2026-11-09",
    title: "Every export uses the printing layout",
    announce: true,
    fixes: [
      "Excel and PDF downloads now always come in the official printing layout. The For records choice is gone, so there is one less thing to pick before you download.",
    ],
  },
  {
    version: "2.47.0",
    date: "2026-11-09",
    title: "New BOSY Report under Advisory",
    announce: true,
    fixes: [
      "Advisers have a new BOSY Report under Advisory. It lists the ARAL learners in your advisory with the Filipino and English reading levels recorded when they were enrolled.",
      "See at a glance how many learners started the year at each reading level, then filter by grade, section or level, or search by name.",
      "The BOSY Report is view-only for now. To correct a starting level, edit the learner.",
    ],
  },
  {
    version: "2.46.4",
    date: "2026-11-09",
    title: "End of Terms Reports opens faster",
    announce: true,
    fixes: [
      "End of Terms Reports opens faster. The page now fetches your class list, subjects and saved grades all at once instead of one after another.",
    ],
  },
  {
    version: "2.46.3",
    date: "2026-11-06",
    title: "Sign-in text sized for phones",
    announce: false,
    fixes: [
      "On phones, the sign-in screens use the same text size as the rest of the app, so buttons like Teachers and School Head no longer look oversized.",
    ],
  },
  {
    version: "2.46.2",
    date: "2026-11-06",
    title: "The sign-in card stays still on phones as you scroll",
    announce: false,
    fixes: [
      "On phones, the picture behind the sign-in card no longer slides inside the glass while you scroll. The background now scrolls with the page.",
    ],
  },
  {
    version: "2.46.1",
    date: "2026-11-06",
    title: "The sign-in screen runs smoothly again",
    announce: true,
    fixes: [
      "The sign-in screen no longer stutters while you type, press a button or watch something move. The glass card looks the same.",
    ],
  },
  {
    version: "2.46.0",
    date: "2026-11-06",
    title: "Buttons respond to your press, and Save shows a tick when it worked",
    announce: true,
    fixes: [
      "Buttons now dip a little when you press them and bounce back when you let go, with a soft light spreading from where you pressed.",
      "When a save works, the Save button draws a circle and a tick and says Saved for a moment. If the save fails, there is no tick.",
    ],
  },
  {
    version: "2.45.0",
    date: "2026-11-06",
    title: "A new sign-in screen, with clearer messages when something is missing",
    announce: true,
    fixes: [
      "The sign-in card is now clear glass over the school picture, and the fields, buttons and links are easier to read.",
      "Choosing Teachers or School Head is one switch, and the button to go on now just says Next. Each step slides in from the side, and going back slides the other way.",
      "If a field is empty or the email is incomplete, the message now shows under that field and the field gives a small shake. Nothing is checked until you press the button.",
      "The Division and District Admin sign-in page has the same look, with the same messages under each field.",
      "On phones, the logos at the top are smaller, so the sign-in card starts higher on the screen.",
      "Corners on cards, buttons, fields and dialogs now follow one set of sizes across LITRACK.",
    ],
  },
  {
    version: "2.44.1",
    date: "2026-11-02",
    title: "Division Summary PDFs are readable, and exports start as PDF",
    announce: true,
    fixes: [
      "The ARAL teachers, ARAL learners and Advisory PDFs no longer squeeze every grade into one table. They print an Overall table first, then a few grades per table, with the school name on each, so the column headings are readable.",
      "Exporting from the Division Summary now starts on PDF. Excel is still in the Format list.",
      "A bookmark or link to the old ARAL Tutors page now opens the ARAL Teachers page instead of a page that does not exist.",
    ],
  },
  {
    version: "2.44.0",
    date: "2026-11-01",
    title: "ARAL tutors are now ARAL teachers, with their own summary page, and a new Advisory summary",
    announce: true,
    fixes: [
      "ARAL tutors are now called ARAL teachers on every screen. The ARAL Tutors pages are now ARAL Teachers, and old links still open them.",
      "Teachers saved as Non-DepEd ARAL Volunteer now show as Non-DepEd ARAL Teacher. Nothing you saved changes, and they still have no advisory class or End of Term.",
      "In the Division Summary, ARAL learners and ARAL teachers are now two pages. ARAL teachers shows DepEd and Non-DepEd ARAL teachers in total and for each grade.",
      "A new Advisory page in the Division Summary counts teachers who advise a section: Advisory, Multi-advisory and Total advisers, then advisers per grade. A teacher with several sections in one grade counts once in that grade. Non-DepEd ARAL teachers and floating teachers are not counted.",
      "The ARAL learners, ARAL teachers and Advisory exports each give one row per school, with a Total row at the bottom.",
    ],
  },
  {
    version: "2.43.0",
    date: "2026-10-29",
    title: "The ARAL learners and tutors export gives one row per school, and exported text no longer spills or gets cut off",
    announce: true,
    fixes: [
      "Exporting ARAL learners and tutors now gives one row per school: ARAL learners, DepEd tutors, Non-DepEd tutors and total tutors first, then the percentages, then learners per grade, with a Total row at the bottom.",
      "In every Division Summary export, long text such as the Why column in Non-compliance now fits its column or wraps onto more lines instead of running over the next cell.",
      "The header at the top of exported sheets, including the region, division, report date and reporting period, now shows in full instead of being cut off.",
    ],
  },
  {
    version: "2.42.0",
    date: "2026-10-14",
    title: "The Non-compliance export lists each flagged school once, with what it is missing",
    announce: true,
    fixes: [
      "Exporting Non-compliance by school now gives one row per flagged school, for example Alabel Central with No encoded data, Pending, Not updated, instead of six rows for every school.",
      "A new Remarks column says what each non-compliance is, such as how many teachers are awaiting approval or which records are missing.",
      "Schools with no flags are left out of that list; the sheet tells you how many there are.",
    ],
  },
  {
    version: "2.41.0",
    date: "2026-10-14",
    title: "Archive is now Remove, with 30 days to change your mind",
    announce: true,
    fixes: [
      "Teachers: Archive is now called Remove. Before a learner is removed you are asked to confirm with Yes, remove or No.",
      "Removed learners move to the Removed list, which replaces Archived. You can restore them from there for 30 days, and each one shows the date it will be deleted.",
      "After 30 days a removed learner is deleted from your school's lists and counts. Learners archived before this update get the full 30 days.",
      "Division, District and Developer Admins: the new Deleted learners page lists learners deleted from the schools you oversee, so you can restore one to their school.",
    ],
  },
  {
    version: "2.40.1",
    date: "2026-10-13",
    title: "The Apspark opening animation plays in full",
    announce: false,
    fixes: [
      "Opening LITRACK from its plain web address no longer cuts the Apspark animation short: you go straight to the sign-in page, and the animation plays there from start to end.",
      "If the animation is interrupted, for example by reloading the page, it plays again on the next visit to the sign-in page instead of being skipped.",
    ],
  },
  {
    version: "2.40.0",
    date: "2026-10-13",
    title: "LITRACK's developer is now credited as Apspark",
    announce: true,
    fixes: [
      "The developer credit now reads Apspark, with the new Apspark logo, in the sidebar and on the opening screen after you sign in.",
      "Tap the Apspark name or logo to open Apspark's Facebook page in a new tab. Tap the version number to see what changed, as before.",
      "The Apspark opening animation on the sign-in page now always plays in full for the same short time, whether the page loads fast or slow.",
    ],
  },
  {
    version: "2.39.0",
    date: "2026-10-13",
    title: "Non-compliance now counts MOSY and says why each school is flagged",
    announce: true,
    fixes: [
      "Non-compliance: once the MOSY period has started, a school is flagged Not updated when an ARAL learner has no MOSY update, and Pending when a MOSY level is saved but the stay or move-out decision is not.",
      "Non-compliance: the table now shows why each school is flagged, with the school's own numbers, for example \"2 teachers awaiting approval\" or \"5 ARAL learners have no MOSY update\". The lists and the export use the same wording.",
    ],
  },
  {
    version: "2.38.1",
    date: "2026-10-12",
    title: "LSEN move-outs can record any reading level",
    announce: true,
    fixes: [
      "MOSY Report: when you move a learner out because they were diagnosed as LSEN or recommended for LSEN assessment, the MOSY reading level list now shows every level, the same as Transferred out.",
    ],
  },
  {
    version: "2.38.0",
    date: "2026-10-09",
    title: "Grade changes now ask for a reason and a confirmation",
    announce: true,
    fixes: [
      "School Heads: Change grade now asks why the learner is moving. Pick a common reason or type your own. The reason is saved with the learner's enrolment record.",
      "Before a grade change goes through, you see a review of the old grade, the new grade and your reason, and confirm it with Yes, change grade.",
    ],
  },
  {
    version: "2.37.0",
    date: "2026-10-08",
    title: "Transfer learners right from the Learners page",
    announce: true,
    fixes: [
      "School Heads: select one or many learners on the Learners page and move them to another section of the same grade. Their adviser changes to that section's adviser.",
      "Teachers: you can now ask to move learners from your advisory to another section. Your School Head approves or declines the request, and you can follow it under Your transfer requests.",
      "School Heads see waiting transfer requests at the top of the Learners page and on the dashboard, and can approve or decline many at once.",
      "Changing a learner's grade, or placing a Floating learner, is now Change grade in the learner's menu on the Learners page. The separate Learner Transfers page is gone.",
    ],
  },
  {
    version: "2.36.1",
    date: "2026-10-08",
    title: "Faster page loads after the sign-in update",
    announce: true,
    fixes: [
      "Pages open faster again: LITRACK no longer re-checks your sign-in with the database on every click.",
      "Your sign-in is now renewed quietly in the background while you work.",
    ],
  },
  {
    version: "2.36.0",
    date: "2026-10-08",
    title: "Sign-in moved to LITRACK's own system",
    announce: true,
    fixes: [
      "You will be asked to sign in once after this update. Please sign in again.",
      "Your password stays the same. Nothing to reset.",
      "Password reset and account emails keep working as before.",
      "Profile photos now load from a new, faster store.",
    ],
  },
  {
    version: "2.35.1",
    date: "2026-10-07",
    title: "Admin sign-in and By school order",
    announce: false,
    fixes: [
      "The admin sign-in page no longer shows the sidebar and header while you sign in.",
      "\"By school\" tables on the Division Summary list schools by district first, then by name, so all Alabel 1 schools come first.",
    ],
  },
  {
    version: "2.35.0",
    date: "2026-10-04",
    title: "Faster Division Summary",
    announce: true,
    fixes: [
      "Division Summary pages open much faster, including for district admins and when you pick one district or school.",
      "Switching between Overall, By district and By school no longer recalculates the same figures.",
      "\"By district\" now shows 5 districts per page with search and sorting, so big summaries stay quick.",
      "Figures are prepared right after each update, so the first visit after an update is fast too.",
      "Summaries for past months refresh hourly.",
      "The admin dashboard and the teacher learner list load faster.",
    ],
  },
  {
    version: "2.34.0",
    date: "2026-10-03",
    title: "Division Summary: see every school at once",
    announce: false,
    fixes: [
      "\"By school\" on the Division Summary now works without picking a district first, on every tab.",
      "School-by-school tables show 25 schools at a time, with Previous and Next to move through the rest.",
      "Search for a school by name or school ID to find it in every table on the page.",
      "Sort any school-by-school table by school name, by total, or by any column, highest or lowest first.",
    ],
  },
  {
    version: "2.33.0",
    date: "2026-10-03",
    title: "Clearer screens, safer saves, and faster pages",
    announce: true,
    fixes: [
      "Screen readers now say the attendance mark and the reading level in each ARAL grid cell, not just the learner's name, and announce the weekly totals as they change.",
      "Error messages and required-field marks are easier to read in dark mode, and checkboxes, radio buttons and menu items are easier to tap and show where the keyboard is.",
      "Approving a teacher now asks you to confirm, and the request only leaves the list once the approval has gone through.",
      "After a learner import, you can see every row that was skipped and why, and download those rows as a CSV file.",
      "If a week fails to load in ARAL Weekly Attendance, the week picker goes back to the week you are looking at, so you can try again.",
      "A renamed school now shows its new name right away.",
      "Restoring a learner never reports success when the restore did not go through.",
      "A learner who transfers to another school drops the old school's ARAL tutor and waits for a tutor at the new school.",
      "Only a School Head can bring back a learner the School Head removed; teachers can still restore learners they archived.",
      "If two people make a school year active at the same moment, the second one sees a clear message instead of an error.",
      "If the system cannot read the submission settings, report pages show them as locked instead of failing to open, and saving waits until the settings can be read.",
      "Dashboards, the header search and the teachers page load faster.",
    ],
  },
  {
    version: "2.32.1",
    date: "2026-10-03",
    title: "MOSY decision asks for the reason first",
    announce: false,
    fixes: [
      "When you move a learner out of ARAL in the MOSY Report, the reason now comes before the reading level, so the levels you see already match the reason you chose.",
    ],
  },
  {
    version: "2.32.0",
    date: "2026-10-03",
    title: "\"Transferred out\" is now a MOSY move-out reason",
    announce: true,
    fixes: [
      "When you move a learner out of ARAL in the MOSY Report, you can now choose \"Transferred out\" as the reason, for every grade. With this reason you can record any of the grade's reading levels.",
    ],
  },
  {
    version: "2.31.1",
    date: "2026-10-02",
    title: "MOSY Report column renamed to BOSY reading level",
    announce: false,
    fixes: [
      "The MOSY Report column and its export now read \"BOSY reading level\".",
    ],
  },
  {
    version: "2.31.0",
    date: "2026-10-02",
    title: "Developing and Transitioning are now separate levels, and a clearer MOSY decision",
    announce: true,
    fixes: [
      {
        text: "Grade 1 to 3 reading levels now list Developing and Transitioning separately. Learners saved as \"Developing or Transitioning\" are marked \"needs update\" until you choose one of the two; reports count them as Developing until then.",
        roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"],
      },
      {
        text: "In the MOSY decision, the reading levels now match the decision. Grade 1 to 3: Stay in ARAL offers Low or High Emergent, and Move out offers Developing, Transitioning or Grade-level Ready. Grade 4 to 10: Stay offers Non-decoder or Frustration, and Move out offers Instructional or Independent.",
        roles: ["TEACHER"],
      },
      {
        text: "Move-out reasons follow the reading level you pick (\"Improved to …\"), and the two LSEN reasons are still there.",
        roles: ["TEACHER"],
      },
      {
        text: "The MOSY Report now shows each learner's BOSY level, the reading level entered when they were first enrolled, instead of the previous month's level.",
        roles: ["TEACHER"],
      },
      {
        text: "You can now permanently remove an archived learner from the Archived Learners tab. You confirm by typing the learner's name, and it cannot be undone.",
        roles: ["TEACHER"],
      },
      {
        text: "On Monthly Reading Level, Grade is now its own filter on computers. On phones, Grade, Section and Gender are together under one Filter button.",
        roles: ["TEACHER"],
      },
    ],
  },
  {
    version: "2.30.0",
    date: "2026-10-02",
    title: "A Management menu for School Heads, and ARAL Tutors pages",
    announce: true,
    fixes: [
      {
        text: "The sidebar now has a Management section with Learners, Teachers and ARAL Tutors. School Setup sits below it, and Learner Transfers has moved into School Setup.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "A new Learners page lists every learner in your school, with totals and filters for grade, section, IP and ARAL.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "A new ARAL Tutors page shows every teacher who tutors ARAL learners, whether they are DepEd or Non-DepEd, how many learners they tutor and in which grades. Totals at the top show how many ARAL learners have a tutor and how many still need one. Filter by grade, search by name, and sort by name or by most ARAL learners.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "Management now has an ARAL Tutors page listing every ARAL tutor in the division, with totals, district, school and grade filters, and sorting by name or by most ARAL learners.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Figure cards on the Management pages no longer cut off long titles on phones and tablets, and result counts show thousands separators (2,618 results).",
        roles: ["SUPER_ADMIN", "SCHOOL_HEAD"],
      },
      {
        text: "Your School Head can now see which teachers tutor ARAL learners on a new ARAL Tutors page.",
        roles: ["TEACHER"],
      },
    ],
  },
  {
    version: "2.29.0",
    date: "2026-10-01",
    title: "A clearer admin menu, with a page for each kind of account",
    announce: true,
    fixes: [
      {
        text: "The admin menu is now grouped as Management (Learners, Teachers, School Heads, Schools, District Admins), School Setup (School Years, End-of-Term Subjects, Report Submissions, Learner Transfers) and Monitoring (Division Summary, Support Inbox). Your old bookmarks still open the right page.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "User Accounts is now split into Teachers, School Heads and District Admins, each with its own counts, search and filters. Teachers can be filtered by district, school, grade and section; School Heads by district and school.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "The new Learners page shows every learner in the division with counts by grade, sex, IP group and ARAL, and a searchable list you can filter by district, school, grade and section.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Schools can now be filtered by district, and District Admins shows which districts have no admin yet.",
        roles: ["SUPER_ADMIN"],
      },
      "This update reorganizes the Division Admin menu. Nothing changes in how teachers and School Heads use LITRACK.",
    ],
  },
  {
    version: "2.28.1",
    date: "2026-10-01",
    title: "MOSY Report readability and safer District Admin password resets",
    announce: true,
    fixes: [
      {
        text: "Long remarks in the MOSY Report now show in full instead of being cut off, so you can read them on a phone or with the keyboard.",
        roles: ["TEACHER", "SCHOOL_HEAD"],
      },
      {
        text: "Screen readers now say \"Filipino\" and \"English\" for the reading levels in the MOSY Report, instead of reading out \"Fil\" and \"Eng\".",
        roles: ["TEACHER", "SCHOOL_HEAD"],
      },
      {
        text: "Issue password for a District Admin now turns on \"choose a new password at next sign-in\" before it changes the password, so a reset that fails halfway can never leave an easy password in place without that step.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.28.0",
    date: "2026-10-01",
    title: "Clearer MOSY columns and easier District Admin passwords",
    announce: true,
    fixes: [
      {
        text: "The MOSY Report now shows Reason and Remarks in separate columns.",
        roles: ["TEACHER"],
      },
      {
        text: "The MOSY reading level now says which language it is in: Filipino for Kinder to Grade 2, English for Grade 3 and up. This shows in the table, the Update window and the export.",
        roles: ["TEACHER"],
      },
      {
        text: "District Admin first-time passwords are now easy to type: your first name, a dot, your last name, then 1234 (for example Juan.Cruz1234). You will be asked to choose your own password after you sign in.",
        roles: ["DISTRICT_ADMIN"],
      },
      {
        text: "Issue password for a District Admin now gives the name-based password (First.Last1234) instead of a random one.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Teachers' MOSY Report now shows Reason and Remarks in separate columns, and labels each MOSY reading level as Filipino or English.",
        roles: ["SCHOOL_HEAD"],
      },
    ],
  },
  {
    version: "2.27.0",
    date: "2026-09-30",
    title: "Fewer ways to lose your work by accident",
    announce: true,
    fixes: [
      "Buttons now say Remove when something can be brought back, and Delete permanently when it can't.",
      {
        text: "Super Admin accounts are now either a Developer Admin or a Division Admin. Both see the same schools, accounts and reports. Audit Log, Error Log, Page Test Lab, Archived Records, Database Console and Demo session now sit under Developer Controls, which only Developer Admins see.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "If you switch week, grade or section with unsaved marks on the weekly attendance, monthly reading level or term grades sheet, LITRACK now asks whether to save them, discard them, or stay. An \"Unsaved changes\" tag shows next to Save until you do.",
        roles: ["TEACHER"],
      },
      {
        text: "Archiving learners from the learner list now asks first, and says they can be restored from Archived Learners.",
        roles: ["TEACHER"],
      },
      {
        text: "Closing the Add or Edit learner window with unsaved changes now asks before throwing them away.",
        roles: ["TEACHER"],
      },
      {
        text: "On phones, the Terms report has a Filters button for section and subject.",
        roles: ["TEACHER"],
      },
      {
        text: "The MOSY decision button now says what it will do (Move out learner or Keep in ARAL), and the removal message for ARAL says records are kept.",
        roles: ["TEACHER"],
      },
      {
        text: "A section can't be removed while learners are still in it. Move them to another section first; the Remove button tells you how many.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "Making a different school year active now asks first, and says new enrolments will go to that year.",
        roles: ["SCHOOL_HEAD"],
      },
      "Changing your email now shows the old and new address before it takes effect.",
      {
        text: "Removed schools are listed under a new Removed tab and can be restored. A restored school comes back turned off.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "\"Clear everything\" for a school can now be fully undone from the database console, including learner records.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Bulk removals that partly fail now show a warning with how many failed, instead of a success message.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "District Summary now has its own page listing every summary.",
        roles: ["DISTRICT_ADMIN", "SUPER_ADMIN"],
      },
      {
        text: "Admin sign-in is harder to guess at: repeated failures from one place are paused for a while.",
        roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
    ],
  },
  {
    version: "2.26.0",
    date: "2026-09-30",
    title: "MOSY Report moves under Advisory",
    announce: true,
    fixes: [
      {
        text: "The sidebar has a new Advisory heading with Learners, End of Terms Reports and MOSY Report. MOSY Report is now below End of Terms Reports instead of under ARAL Program.",
        roles: ["TEACHER"],
      },
      {
        text: "The MOSY Report now lists the ARAL learners in your own advisory sections, instead of the learners you tutor.",
        roles: ["TEACHER"],
      },
      {
        text: "The MOSY Report is for DepEd teachers who advise a section. Non-DepEd ARAL Volunteers and floating teachers see it in the sidebar with the reason it is closed to them.",
        roles: ["TEACHER"],
      },
      {
        text: "When you choose Stay for a learner who was moved out of ARAL, the MOSY window now tells you that you will become their ARAL teacher before you save.",
        roles: ["TEACHER"],
      },
      {
        text: "The grade filter on the MOSY Report now lists Kinder first, then Grade 1, Grade 2 and so on.",
        roles: ["TEACHER"],
      },
      {
        text: "MOSY submissions are locked for now. You can still view and export the MOSY Report, but Update is turned off until it is opened.",
        roles: ["TEACHER", "SCHOOL_HEAD"],
      },
      {
        text: "A new Lock MOSY submissions switch on the Submissions page decides whether teachers can save MOSY updates. It starts on.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.25.0",
    date: "2026-09-30",
    title: "Clearer messages when something goes wrong",
    announce: true,
    fixes: [
      "When sign-in fails, the message now appears under the field that is wrong. A wrong email shows under Email, and a wrong password shows under Password.",
      "If your internet connection drops, LITRACK now says \"No internet connection\" instead of a general error, and a bar at the bottom of the screen tells you that changes won't save until you're back online.",
      "If the database is slow or down, the message now says so, instead of a general \"something went wrong\".",
      "A save that fails no longer clears the page. What you typed stays in the form so you can try again.",
      "If LITRACK was updated while you had a page open, you're asked to reload the page instead of seeing an error.",
      "Loading messages and buttons no longer stay stuck when a save fails.",
      "Save buttons now say what they save, such as Save attendance or Save reading levels.",
      {
        text: "Confirmations for deleting a backup, restoring a backup, turning a school off, and resetting a School Head's password now say exactly what will happen and whether it can be undone.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Empty lists now tell you whether nothing exists yet or your search and filters are hiding everything, with a link to clear the filters.",
        roles: ["SUPER_ADMIN", "DISTRICT_ADMIN"],
      },
    ],
  },
  {
    version: "2.24.0",
    date: "2026-09-30",
    title: "MOSY Report for ARAL tutors",
    announce: true,
    fixes: [
      {
        text: "There is a new MOSY Report page under ARAL Program, below ARAL Profiling. It lists every ARAL learner you tutor, across all your grades, with their latest monthly reading level.",
        roles: ["TEACHER"],
      },
      {
        text: "Press Update on a learner to choose whether they move out of ARAL or stay, and set their middle-of-year reading level. Changing the level alone never removes a learner from ARAL.",
        roles: ["TEACHER"],
      },
      {
        text: "Export the MOSY Report to Excel or PDF from its own page, in the DepEd report format with the school header and signature lines. It follows the filters you have set. The MOSY Report is no longer in the Reports page.",
        roles: ["TEACHER"],
      },
      {
        text: "Moving a learner out asks for a reason and lets you add a short remark. The reason list shows only the reading levels above the learner's last recorded level, plus the two LSEN reasons for every grade. Learners you move out stay on the page for the rest of the school year, so you can still change your decision.",
        roles: ["TEACHER"],
      },
      {
        text: "ARAL tutors can now record each learner's middle-of-year (MOSY) reading level and whether the learner moves out of ARAL or stays, with the reason. A learner moved out no longer counts as an ARAL learner.",
        roles: ["SCHOOL_HEAD", "SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.23.1",
    date: "2026-09-30",
    title: "Teachers search box moves to the left",
    announce: true,
    fixes: [
      "On the Teachers page the search box now comes first, on the left, at a fixed smaller width, with the filters and Sort by after it.",
    ],
  },
  {
    version: "2.23.0",
    date: "2026-09-30",
    title: "Search as you type, and find teachers by grade and section",
    announce: true,
    fixes: [
      "The Teachers page puts Filter teachers, Grade, Section, Sort by and the search box in one row. Pick a grade, then a section, to see who advises it.",
      "Search boxes across LITRACK now search as you type, after a short pause. There is no Search button to press; Enter still searches right away.",
      "Every search box has a magnifying glass and an × button that clears it.",
    ],
  },
  {
    version: "2.22.1",
    date: "2026-09-30",
    title: "Kinder reads in Filipino only, and DepEd tutors are counted",
    announce: true,
    fixes: [
      "Kinder learners now get a Filipino reading level only. The English reading level is no longer asked for Kinder, the same as Grade 1 and Grade 2.",
      "Teachers serving as ARAL tutors now counts DepEd teachers correctly. Tutors with a DepEd designation were shown as Not answered before.",
    ],
  },
  {
    version: "2.22.0",
    date: "2026-09-30",
    title: "Find teachers by the grade they advise",
    announce: true,
    fixes: [
      "User Accounts has a Grade filter. Set Role to Teacher, then pick a grade to see only the teachers who advise a section of that grade.",
    ],
  },
  {
    version: "2.20.0",
    date: "2026-09-28",
    title: "Export one kind of non-compliance",
    announce: true,
    fixes: [
      "The Non-compliance summary has a Flag filter. Pick one kind, such as No encoded data, to see only those schools.",
      "Export follows the Flag filter: the file lists only the schools with that flag, and its name says which flag it is.",
    ],
  },
  {
    version: "2.19.0",
    date: "2026-09-28",
    title: "Password reset links that keep working",
    announce: true,
    fixes: [
      "Password reset links no longer show \"expired\" because your email app checked the link first. The link now opens a page with a Continue button.",
      "If you open a reset link a second time, you go straight to setting your new password instead of seeing an error.",
      "After you ask for a reset link, the page asks you to wait 2 minutes before asking again and reminds you that only the newest email works.",
      "Search boxes with a label above them now show the magnifier inside the box again.",
      { text: "On User Accounts you can filter by District admin and see how many there are, then view, sign in as, or reset any of them.", roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.18.1",
    date: "2026-09-27",
    title: "District pages are easier to find your way around",
    announce: true,
    fixes: [
      "For district admins: the side menu now lists Schools, Announcements, Transfers, Revision access and Support first, so you no longer scroll past the summaries to reach them.",
      "For district admins: menu names now match the page they open: Unlocks is Revision access, Compliance is Non-compliance, and Attendance is Weekly attendance.",
      "For district admins: the Schools, Announcements, Transfers, Revision access, Support and Settings pages open with a short header, so the page's work starts near the top.",
      "For district admins: with one district, the Overview no longer repeats it in a half-empty card, and the Schools list drops its District column.",
    ],
  },
  {
    version: "2.18.0",
    date: "2026-09-27",
    title: "Search boxes that work the same everywhere",
    announce: true,
    fixes: [
      "Every search box now has a clear (×) button, and pressing Escape empties it.",
      "Search boxes and dropdown pickers are full touch size on phones, including the search at the top of the page.",
      "On a phone, the keyboard shows a Search key when you type in a search box.",
      "In dropdown pickers, Escape closes the list even after you have typed a filter.",
      "The School Head dashboard no longer shows a Recent activity card; Recent notices now use the full width.",
      { text: "The audit log now keeps security events only (failed sign-ins, password and account changes, exports, restores, school views), so the database stays within its storage limit. Last sign-in is still shown on each account.", roles: ["SUPER_ADMIN"] },
      { text: "The Audit Log page now lists security events only, such as exports and account changes.", roles: ["SCHOOL_HEAD"] },
      { text: "The admin dashboard activity chart now shows attendance recorded over the last 7 days.", roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.17.1",
    date: "2026-09-27",
    title: "Tablet fixes",
    announce: true,
    fixes: [
      "On a tablet held sideways, the side menu now really does start folded after you sign in.",
      "On a tablet, search boxes, dropdowns and small buttons are full touch size again instead of shrinking.",
      "In Weekly Attendance, you can type spaces in a day's Optional details box again.",
      "If your device is set to reduce motion, the saving spinner keeps turning so you can tell it is still working.",
    ],
  },
  {
    version: "2.17.0",
    date: "2026-09-26",
    title: "Easier to use on tablets, and safer backups",
    announce: true,
    fixes: [
      "On a tablet held upright, buttons, boxes and menus are now full touch size instead of the small desktop size, so they are easier to tap.",
      "On a tablet held sideways, the side menu starts folded so your page has more room. Tap the menu button to open it, and it stays the way you leave it.",
      "In Weekly Attendance, the day buttons and checkboxes are bigger to tap, learner names stay in view when you scroll across the week, and the totals are easier to read.",
      "Changing one attendance mark no longer makes the whole week redraw, so the grid stays quick with a full class.",
      "If your device is set to reduce motion, windows and menus now open without animation.",
      {
        text: "Daily backups work again on the live system, and restoring from the undo point works again.",
        roles: ["SUPER_ADMIN"],
      },
      "Notifications you have read are cleared after 90 days, and all notifications after 180 days.",
      {
        text: "Audit history is kept for two years.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.16.1",
    date: "2026-09-26",
    title: "District pages open faster",
    announce: true,
    fixes: [
      "The District Overview is ready sooner after you sign in.",
      "District pages do less repeated work each time they load.",
      "On the Schools list, a school's page starts loading as soon as you point at it, so it opens faster.",
      "On the District Overview, Summaries now sit right under Your districts instead of after a large empty space.",
    ],
  },
  {
    version: "2.16.0",
    date: "2026-09-26",
    title: "Faster pages and easier-to-read buttons",
    announce: true,
    fixes: [
      "In Term Grades, press Enter or the arrow keys to move to the next score box, so you can type a whole class without reaching for the mouse.",
      "Weekly Attendance and Monthly Reading Level open a little faster.",
      "The logo and pictures load once and are then kept on your device, so pages use less mobile data.",
      "Text boxes have a clearer outline, so they are easier to see outdoors or on a dim screen.",
      "Delete and archive buttons, and the amber buttons in dark mode, are easier to read.",
      "In your profile, a list at the top shows every box that still needs fixing.",
      "Opening Settings no longer flashes the dashboard before your settings appear.",
    ],
  },
  {
    version: "2.15.0",
    date: "2026-09-26",
    title: "ARAL learners and tutors in the summaries",
    announce: false,
    fixes: [
      "District and Division summaries now show how many ARAL learners each grade level has, and how many DepEd teachers serve as ARAL tutors.",
    ],
  },
  {
    version: "2.14.1",
    date: "2026-09-25",
    title: "Fewer background sign-in checks",
    announce: false,
    fixes: [
      "Pages check your sign-in without a round trip to the sign-in server each time, so moving between pages does less waiting.",
      "A LITRACK tab left open in the background no longer keeps reloading pages you are not looking at.",
    ],
  },
  {
    version: "2.14.0",
    date: "2026-09-25",
    title: "A fresh look for the district and division pages",
    announce: true,
    fixes: [
      {
        text: "Your overview now greets you like the School Head dashboard, with headline figures, what needs your attention, and a card for each of your districts.",
        roles: ["DISTRICT_ADMIN"],
      },
      {
        text: "Every Division Office page has the same look as the School Head pages, and each one fits a phone or tablet screen.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Test Lab can open a district admin's portal, and User Accounts can sign in as a district admin, to see exactly what they see.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "When you sign in as someone who still has to change their password, you go straight to their pages and their password prompt is left for them.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "To see figures school by school for the whole division, pick a district first, so the page loads quickly.",
        roles: ["SUPER_ADMIN"],
      },
      "The welcome notice no longer comes back after you close it.",
      "Buttons, filters and small labels in chat, support and settings are easier to tap and read on a phone.",
    ],
  },
  {
    version: "2.13.0",
    date: "2026-09-25",
    title: "District admins and the Division Summary",
    announce: true,
    fixes: [
      {
        text: "Welcome! Your district portal shows your schools, their learners, reading levels, attendance, end-of-term grades, compliance and teacher profiles, and lets you export any of it.",
        roles: ["DISTRICT_ADMIN"],
      },
      {
        text: "District admins can now sign in at the admin sign-in page. Each one sees and manages only the schools in their own districts.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Division Summary shows learners, reading, attendance, grades, compliance and profiling for all schools, by district and by school, with Excel and PDF export.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Your school's district, division and region are now set by the division office.",
        roles: ["SCHOOL_HEAD"],
      },
      {
        text: "Announcements from your district or division office now appear with your own, marked with where they came from.",
        roles: ["SCHOOL_HEAD"],
      },
      "Page subtitles on phones and tablets now show in full instead of being cut off.",
    ],
  },
  {
    version: "2.12.1",
    date: "2026-09-24",
    title: "Dashboards and forms are easier to read and tap",
    announce: true,
    fixes: [
      "On laptop screens, the Teacher and School Head dashboards no longer squeeze their cards: titles, buttons and chart labels fit on one line.",
      "The Learners by Grade Level chart shows on phones again, and its grade labels no longer run into each other.",
      "Page titles are no longer covered by the banner drawing on phones and tablets.",
      "On a phone, the End of Terms Reports page shows the full grade name, the term dates and a roomier search box.",
      "Choices you tap often are bigger on a phone or tablet: For printing or For records, the ARAL Profile answers, the Kindergarten domain filters, the ARAL Profiling tabs and the advisory remove button.",
      "Small labels across the dashboards, grids and tables are a little larger and easier to read.",
      "The Reports page no longer runs slightly off the side of a 1024-pixel-wide screen.",
    ],
  },
  {
    version: "2.12.0",
    date: "2026-09-24",
    title: "School Head pages fit phones and tablets",
    announce: true,
    fixes: [
      "On a phone or tablet, the Teachers tabs, ARAL assignments and the Audit log now show each row as an easy-to-read list instead of a wide table you had to scroll sideways.",
      "Term Subjects and Sections rows stack neatly on a phone, with bigger buttons that are easier to tap.",
      "The Reports page no longer runs off the side of a phone or tablet screen.",
      "On the dashboard, the IP learners table fits a phone screen, and the reading profile charts keep their labels inside the card.",
      "Nothing changes on a computer screen.",
    ],
  },
  {
    version: "2.11.0",
    date: "2026-09-23",
    title: "Reports print on the official DepEd layout, or export as a plain table",
    announce: true,
    fixes: [
      "Every Excel and PDF report now uses the official layout: the Kagawaran ng Edukasyon seal at the top, the DepEd heading with your region, division, district and school, the report title, School ID, school year and report date, then the table.",
      "Reports end with Prepared by, Checked by and Noted by signature lines, and the DepEd, Bagong Pilipinas and Division of Sarangani logos at the bottom.",
      "Excel files are set up for A4 printing: fitted to the page width, the table heading repeats on every page, and each page is numbered.",
      "Before you download an Excel file, choose For printing (the official layout) or For records (a plain table you can sort, filter or import). LITRACK remembers your choice.",
    ],
  },
  {
    version: "2.10.0",
    date: "2026-09-23",
    title: "Every report now carries the school header and a signed-off footer",
    announce: true,
    fixes: [
      "Every Excel and PDF you export now starts with the School ID, school name, region, division, district, school year, grade and section, and who prepared it.",
      "Every export now ends with Prepared by and Noted by (your School Head), a note that the report is system-generated, and the DepEd, Bagong Pilipinas and Division of Sarangani logos.",
      "This covers the Reports Hub, learner lists, End of Term grades and the Kindergarten checklist.",
    ],
  },
  {
    version: "2.9.0",
    date: "2026-09-23",
    title: "Reports in DepEd format, with every learner listed",
    announce: true,
    fixes: [
      "MOSY Report is now the first report on the Reports Hub.",
      "Attendance, Reading Level and End of Term reports now list every learner and every date in the range. Anything not yet filled in stays blank, so you can see what is missing.",
      "The Attendance report follows the SF2 layout: one sheet per month, boys then girls, x for absent, L for late, E for excused, grey for days not yet recorded, and daily totals with average daily attendance.",
      "The MOSY Report opens with a summary per grade and sex, using the CRLA levels for Grades 1–3 and the Phil-IRI levels for Grades 4 and up.",
      "Every exported sheet now starts with the School ID, school name, region, division, district and school year.",
      "If you pick no dates, reports cover the school year so far.",
      {
        text: "Non-DepEd ARAL Volunteers and floating teachers now see End of Term grades greyed out with the reason, since they do not advise a section.",
        roles: ["TEACHER"],
      },
    ],
  },
  {
    version: "2.8.1",
    date: "2026-09-23",
    title: "Sort by on the two ARAL entry sheets",
    announce: false,
    fixes: [
      // Unrestricted: a Super Admin opens both sheets too, read-only, and
      // sees the same dropdown and the same surname-first names.
      "Weekly Attendance and Monthly Reading Level were the two sheets the new Sort by dropdown missed. Both have it now, alongside the options that suit them — by section, by who has the most absences this week, or by Filipino reading level.",
      "Learner names on those two sheets now read surname-first, matching every other list.",
      {
        text: "Sorting Weekly Attendance no longer reloads the sheet, so marks you have typed but not yet saved stay exactly where they are.",
        roles: ["TEACHER", "SCHOOL_HEAD"],
      },
      {
        text: "Fixed a fault on Monthly Reading Level where paging through a long roster could show the same learner on two pages and leave another off entirely.",
        roles: ["TEACHER", "SCHOOL_HEAD"],
      },
    ],
  },
  {
    version: "2.8.0",
    date: "2026-09-23",
    title: "Sort any list, names read surname-first, and a new MOSY report",
    announce: true,
    fixes: [
      "Every list now has a Sort by dropdown. Alphabetical is always there, alongside options that suit each list — grade level, section, date added, reading level, status, and so on. Your choice stays in the address, so a sorted list can be bookmarked or shared and it comes back the same way.",
      "Names now read surname-first everywhere — \"Dela Cruz, Juan Miguel\" — in every table and in every Excel and PDF you download, matching the DepEd forms you copy them onto. Alphabetical now means by surname, as you would expect on a class list.",
      "Searching still finds a learner whether you type the given name or the surname first.",
      "Next and Previous now respond the moment you click them, and the list shows a loading placeholder while it fetches, instead of sitting still for a few seconds with no sign anything happened. The same applies to sorting, filtering and searching.",
      {
        text: "A new MOSY report on the Reports page. One click gives you the mid-year reading level profile for every grade, in English and in Filipino, together with your ARAL profiling results and a learner-by-learner appendix. It still generates for learners who have no ARAL profile yet.",
        roles: ["TEACHER", "SCHOOL_HEAD"],
      },
      {
        text: "The learner spreadsheet's \"Full name\" column is now called \"Name\" and reads surname-first. The separate First, Middle and Last name columns are unchanged, so re-importing a sheet still works.",
        roles: ["TEACHER", "SCHOOL_HEAD"],
      },
      {
        text: "The Schools list now opens in alphabetical order rather than newest-first.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.7.0",
    date: "2026-09-19",
    title: "The training schools are gone from the login page",
    announce: true,
    fixes: [
      "The practice district and its three practice schools no longer appear in the District and School lists when you sign in. They were only ever there for training videos, and they are now invisible to everyone except an administrator who deliberately opens them.",
      "Those practice schools can no longer be signed in to, or registered against, by anyone else — not even with a link or a saved page.",
      {
        text: "Demo data is now opened per browser, from Page Test Lab or Settings › Demo session, instead of a switch that showed it to every school at once. Opening a session reveals the practice district in your browser alone for up to four hours, and it ends when you sign out, end it, or close the browser.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Dashboard figures count the practice schools only while your demo session is open, so the numbers you report upward stay real.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "2.6.0",
    date: "2026-09-19",
    title: "A new School Head dashboard, and every School Head page redesigned",
    announce: true,
    fixes: [
      "Your dashboard has been rebuilt. It opens with a greeting and your school's figures as cards you can click straight through to, followed by how many learners are in ARAL, how many are Indigenous Peoples learners, and how this week's ARAL attendance is going. Charts and recent activity are still there, further down.",
      "A new panel gathers what needs you: teachers waiting for approval, sections with no adviser, and a school year that has not been set. The most urgent sits at the top, and each one is a link to the page where you fix it.",
      "Every School Head page now carries the same banner and layout as the teacher pages, so moving between them no longer feels like two different apps.",
      "The Audit page can now be searched by who did something or what they did, and narrowed to a date range. It also pages properly instead of stopping at the most recent hundred entries.",
      "Your profile now asks for your gender, which chooses the artwork on your dashboard and settings pages.",
      "The Teachers list no longer shows an empty page when you have no inactive teachers, and the Indigenous Peoples learners page now shows a loading screen instead of a blank one.",
      "Approving a teacher now updates the count on your dashboard straight away, instead of leaving the old number for up to a minute.",
      "The Teachers item in the sidebar now shows how many teachers are waiting for your approval, so you can see the queue without opening the page.",
    ],
  },
  {
    version: "2.5.0",
    date: "2026-09-18",
    title: "Profile photos",
    announce: true,
    fixes: [
      "You can now add a profile photo. Open Settings → Profile, choose a picture, then drag and zoom to frame your face before saving. Your photo appears in the top bar and the side menu.",
      "Pick any photo from your phone or computer — LITRACK shrinks it for you, so a large picture will not use up your data. Location details that phones store inside a photo are removed before it is saved.",
      "You can change or remove your photo at any time from the same page.",
      { text: "You can remove a teacher's photo from the Teachers page if it is not appropriate. The teacher is told their photo was removed.", roles: ["SCHOOL_HEAD"] },
      { text: "You can remove any account's photo from Accounts, or from the account's profile window.", roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.4.1",
    date: "2026-09-18",
    title: "Behind-the-scenes clean-up",
    announce: false,
    fixes: [
      "Lists, search boxes, dialogs and the side menu now update in the same moment you act, instead of a split second later. Nothing looks different.",
    ],
  },
  {
    version: "2.4.0",
    date: "2026-09-18",
    title: "Faster pages, and a better fit on tablets",
    announce: true,
    fixes: [
      "Pages load faster. The pictures at the top of pages are now a fraction of their old size, so they appear sooner on slow connections.",
      "On a tablet, the search box now shows in the top bar, dashboard cards sit three to a row, and the sign-in screen is centred. Phones and computers look the same as before.",
      "The Assistant now loads only when you open it, so every other page starts a little quicker.",
      { text: "The Super Admin menu and header no longer wait for chat notifications before showing.", roles: ["SUPER_ADMIN"] },
      "LITRACK now runs on a newer version of its web framework.",
    ],
  },
  {
    version: "2.3.0",
    date: "2026-09-17",
    title: "Tidier menus, and a Page Test Lab for Super Admins",
    announce: true,
    fixes: [
      { text: "The side menu is now grouped under clear headings, and several items have clearer names — for example End-of-Term Subjects, Learner Transfers and Audit Log. Every page is still where it was.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "New Page Test Lab under QA & Data. Open any School Head or Teacher page as a demo account, in the demo school only, without making a login of your own. Profile, password and email forms there only preview what would be saved.", roles: ["SUPER_ADMIN"] },
      { text: "There is now one demo school instead of three. Press Reset test data in Page Test Lab once to remove the other two.", roles: ["SUPER_ADMIN"] },
      { text: "Support tickets, chats and errors that come from the demo school now carry a Demo tag.", roles: ["SUPER_ADMIN"] },
      "A few buttons — on the Assistant, the Student Profile tabs, and the update welcome screen — now match the rest of LITRACK, including the outline you see when moving through them with the keyboard.",
    ],
  },
  {
    version: "2.2.1",
    date: "2026-09-17",
    title: "Clearer Grade 1 marks, and old advisories let go of their learners",
    announce: true,
    fixes: [
      "A learner you no longer advise now leaves your Learners list. Before, a section you were moved off kept its learners attached to you. If one of them still needs you as their ARAL tutor, ask your School Head to set that again.",
      "On the Grade 1 sheet, the empty choice now reads \"Unassigned\" instead of \"Clear\", each mark has its own colour, and a guide under the sheet spells out what A, B, C, D and E mean.",
      "The button that hides the Assistant on a phone now says \"Hide\", so it is clear what it does.",
    ],
  },
  {
    version: "2.2.0",
    date: "2026-09-17",
    title: "Letter marks for Grade 1, and a way to tuck the Assistant away",
    announce: true,
    fixes: [
      "Grade 1 End of Terms grades are now picked from a list — A – Advancing, B – Benchmarking, C – Connecting, D – Developing, E – Emerging — instead of typed as numbers. Grade 1 sheets no longer show a General Average.",
      "A Grade 1 grade saved as a number before this update still shows on the sheet and in exports. Pick a letter for that learner to replace it.",
      "On a phone, the Assistant now has a Hide button. Hiding it leaves a small arrow tab at the edge of the screen; tap that to bring it back. Each account keeps its own choice on that phone, even after you log out and back in.",
    ],
  },
  {
    version: "2.1.1",
    date: "2026-09-17",
    title: "Password reset links open LITRACK again",
    announce: true,
    fixes: [
      "The link in a Forgot Password email now opens the LITRACK reset page. Before, it opened a page that could not be reached. If you already got a reset email, request a new one.",
    ],
  },
  {
    version: "2.1.0",
    date: "2026-09-17",
    title: "Choose which advisory a teacher keeps",
    announce: true,
    fixes: [
      { text: "Your Grades on the dashboard now counts only the grades you advise. Before, one ARAL learner from another grade made it show an extra grade.", roles: ["TEACHER", "SUPER_ADMIN"] },
      { text: "When you switch a multi-advisory teacher to One advisory section, you now pick which section they keep. Before, the first section in the list was kept without asking.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
    ],
  },
  {
    version: "2.0.2",
    date: "2026-09-17",
    title: "Student Profile tabs show on phones",
    announce: false,
    fixes: [
      "On phones, the Student Profile window shows its Profile, Attendance, Reading Level, Grades and ARAL Progress tabs again. Before, they were squeezed into a thin gray line.",
    ],
  },
  {
    version: "2.0.1",
    date: "2026-09-17",
    title: "ARAL menu links open the right page on phones",
    announce: false,
    fixes: [
      { text: "Weekly Attendance and Monthly Reading Level in the side menu now open their own pages, even when you have ARAL learners in more than one grade. Before, both opened the ARAL Program page.", roles: ["TEACHER", "SUPER_ADMIN"] },
      "The side menu on phones opens and closes faster, without the sliding highlight.",
    ],
  },
  {
    version: "2.0.0",
    date: "2026-09-17",
    title: "Welcome to LitRack v2",
    announce: true,
    welcome: {
      headline: {
        en: "Welcome to Litrack v2!",
        fil: "Maligayang pagdating sa Litrack v2!",
      },
      intro: {
        en: "A more modern, faster, and more complete learner profiling system — built to make teaching and learning management easier for you.",
        fil: "Isang mas moderno, mas mabilis, at mas kumpletong sistema ng learner profiling — nilikha upang gawing mas madali ang pagtuturo at pamamahala ng pagkatuto.",
      },
      highlightsTitle: {
        en: "What's New in Litrack v2",
        fil: "Mga Bago sa Litrack v2",
      },
      highlightsSubtitle: {
        en: "New features and improvements to give you a better experience.",
        fil: "Mga bagong feature at pagpapabuti para sa mas mahusay na paggamit.",
      },
      highlights: [
        {
          icon: "profiling",
          tone: "violet",
          title: {
            en: "Improved Learner Profiling",
            fil: "Pinahusay na Learner Profiling",
          },
          body: {
            en: "Easier and faster encoding with a cleaner, modern interface.",
            fil: "Mas madali at mas mabilis na pag-encode sa malinis at modernong anyo.",
          },
        },
        {
          icon: "reports",
          tone: "emerald",
          title: {
            en: "Enhanced Reports",
            fil: "Mas Mahusay na mga Ulat",
          },
          body: {
            en: "Generate End of Term Reports with updated formats and more options.",
            fil: "Gumawa ng End of Term Reports gamit ang bagong format at mas maraming pagpipilian.",
          },
        },
        {
          icon: "analytics",
          tone: "blue",
          title: {
            en: "Better Analytics",
            fil: "Mas Malinaw na Datos",
          },
          body: {
            en: "Visual insights to help you monitor learner progress.",
            fil: "Mga larawan at bilang na tumutulong sa pagsubaybay sa pag-unlad ng mga mag-aaral.",
          },
        },
        {
          icon: "mobile",
          tone: "amber",
          title: {
            en: "Mobile Friendly",
            fil: "Madaling Gamitin sa Phone",
          },
          body: {
            en: "Access key features anytime, anywhere.",
            fil: "Buksan ang mahahalagang bahagi anumang oras, saanman.",
          },
        },
        {
          icon: "speed",
          tone: "rose",
          title: {
            en: "Instant Updates",
            fil: "Agad na Pagbabago",
          },
          body: {
            en: "What you save, archive or delete shows up right away.",
            fil: "Ang iyong sine-save, ina-archive o binubura ay agad na makikita.",
          },
        },
        {
          icon: "workflow",
          tone: "purple",
          title: {
            en: "Streamlined Workflow",
            fil: "Mas Maayos na Daloy ng Gawain",
          },
          body: {
            en: "A smoother and more organized experience for teachers and school heads.",
            fil: "Mas maayos at organisadong paggamit para sa mga guro at school head.",
          },
        },
      ],
      guide: [
        {
          icon: "dashboard",
          tone: "violet",
          title: {
            en: "Start at your Dashboard",
            fil: "Magsimula sa iyong Dashboard",
          },
          body: {
            en: "See your grades, learners, ARAL learners and pending profiles at a glance. Each card opens the page behind it.",
            fil: "Tingnan sa isang sulyap ang iyong mga baitang, mag-aaral, ARAL learners at mga profile na hindi pa kumpleto. Bawat card ay nagbubukas ng pahina nito.",
          },
          href: "/teacher",
          roles: ["TEACHER"],
        },
        {
          icon: "learners",
          tone: "blue",
          title: {
            en: "Find any learner",
            fil: "Hanapin ang anumang mag-aaral",
          },
          body: {
            en: "On Learners, switch advisories from the banner, filter by grade, section, gender or ARAL status, and open a learner's menu to view, enroll in ARAL or archive.",
            fil: "Sa Learners, pumili ng advisory sa banner, i-filter ayon sa baitang, seksyon, kasarian o ARAL status, at buksan ang menu ng mag-aaral upang tingnan, i-enroll sa ARAL o i-archive.",
          },
          href: "/teacher/learners",
          roles: ["TEACHER"],
        },
        {
          icon: "aral",
          tone: "emerald",
          title: {
            en: "Run the ARAL Program",
            fil: "Isagawa ang ARAL Program",
          },
          body: {
            en: "Under ARAL Program in the side menu: record Weekly Attendance, enter the Monthly Reading Level, and complete ARAL Profiling for each learner you tutor.",
            fil: "Sa ARAL Program sa side menu: itala ang Weekly Attendance, ilagay ang Monthly Reading Level, at kumpletuhin ang ARAL Profiling ng bawat mag-aaral na iyong tinuturuan.",
          },
          href: "/teacher/aral",
          roles: ["TEACHER"],
        },
        {
          icon: "reports",
          tone: "amber",
          title: {
            en: "Finish the term",
            fil: "Tapusin ang markahan",
          },
          body: {
            en: "End of Terms Reports opens on your advisory. Kindergarten advisers rate the competency checklist instead, and both can be exported or printed.",
            fil: "Ang End of Terms Reports ay bubukas sa iyong advisory. Ang mga Kindergarten adviser ay magmamarka sa competency checklist, at parehong maaaring i-export o i-print.",
          },
          href: "/teacher/terms-reports",
          roles: ["TEACHER"],
        },
        {
          icon: "dashboard",
          tone: "violet",
          title: {
            en: "Start at your Dashboard",
            fil: "Magsimula sa iyong Dashboard",
          },
          body: {
            en: "Your school's learners, teachers and ARAL progress at a glance.",
            fil: "Ang mga mag-aaral, guro at ARAL progress ng iyong paaralan sa isang sulyap.",
          },
          href: "/school-head",
          roles: ["SCHOOL_HEAD"],
        },
        {
          icon: "teachers",
          tone: "blue",
          title: {
            en: "Manage your teachers",
            fil: "Pamahalaan ang iyong mga guro",
          },
          body: {
            en: "Approve new teachers, set their advisories and roles, and see changes the moment you save them.",
            fil: "Aprubahan ang mga bagong guro, itakda ang kanilang advisory at role, at makita ang pagbabago sa sandaling i-save.",
          },
          href: "/school-head/teachers",
          roles: ["SCHOOL_HEAD"],
        },
        {
          icon: "checklist",
          tone: "emerald",
          title: {
            en: "Review Kindergarten checklists",
            fil: "Suriin ang Kindergarten checklist",
          },
          body: {
            en: "Open Kindergarten Checklist to view each learner's competency ratings, then export or print them.",
            fil: "Buksan ang Kindergarten Checklist upang tingnan ang marka ng bawat mag-aaral sa bawat competency, at i-export o i-print ang mga ito.",
          },
          href: "/school-head/terms-reports/kinder",
          roles: ["SCHOOL_HEAD"],
        },
        {
          icon: "schools",
          tone: "violet",
          title: {
            en: "Oversee every school",
            fil: "Subaybayan ang bawat paaralan",
          },
          body: {
            en: "Schools, accounts, submissions and audit logs are where they were. Open a school to see it as its School Head does.",
            fil: "Ang mga paaralan, account, submission at audit log ay nasa dating lugar. Buksan ang isang paaralan upang makita ito gaya ng School Head.",
          },
          href: "/admin/schools",
          roles: ["SUPER_ADMIN"],
        },
        {
          icon: "reports",
          tone: "emerald",
          title: {
            en: "Keep term subjects in step",
            fil: "Panatilihing magkatugma ang mga subject",
          },
          body: {
            en: "Default Term Subjects can now reset every school's End of Terms subjects in one step.",
            fil: "Sa Default Term Subjects, maaari nang ibalik sa default ang End of Terms subjects ng bawat paaralan sa isang hakbang.",
          },
          href: "/admin/term-subjects",
          roles: ["SUPER_ADMIN"],
        },
        {
          icon: "help",
          tone: "amber",
          title: {
            en: "Help is always nearby",
            fil: "Ang tulong ay laging malapit",
          },
          body: {
            en: "Ask the assistant in the corner when you are stuck. These notes stay under Updates in the bell, and every release is listed on the changelog.",
            fil: "Magtanong sa assistant sa sulok kung kailangan ng tulong. Ang mga tala ay nasa Updates ng bell, at ang bawat release ay nakalista sa changelog.",
          },
        },
      ],
    },
    fixes: [
      { text: "New teacher dashboard: a greeting banner, cards for your grades, learners, ARAL learners and pending profiles, attendance and reading summaries, a calendar, and a daily quote.", roles: ["TEACHER", "SUPER_ADMIN"] },
      "New side menu and header. The highlight slides to the page you open, and the account menu works on phones.",
      { text: "Learners page: a banner, colored summary cards, an advisory switcher, every filter in one bar, a menu on each row, and a list made for phones.", roles: ["TEACHER", "SUPER_ADMIN"] },
      { text: "Archiving or restoring a learner removes them from the list the moment you click. If it fails, they come back and you are told why.", roles: ["TEACHER", "SUPER_ADMIN"] },
      { text: "Weekly Attendance shows the week's totals up front, and the grade and section pickers sit together under the banner.", roles: ["TEACHER", "SUPER_ADMIN"] },
      { text: "Monthly Reading Level shows five summary cards and a Reading Level Guide that uses the same colors as the grid.", roles: ["TEACHER", "SUPER_ADMIN"] },
      { text: "ARAL Profiling has a new banner, four summary cards, and a list made for phones.", roles: ["TEACHER", "SUPER_ADMIN"] },
      "End-of-Term Reports use one advisory picker, placed in the banner.",
      "Kindergarten's End-of-Term report is now the DepEd competency checklist: 62 competencies rated BG, DV or CO for each term. Teachers fill it in, School Heads can view it, and both can export it to Excel or print it.",
      { text: "The side menu now highlights the right page when you open a learner's ARAL profile, attendance or reading level.", roles: ["TEACHER", "SUPER_ADMIN"] },
      { text: "Profile Settings have a new layout with a summary of how complete your profile is. You can add your gender, which picks your dashboard picture.", roles: ["TEACHER", "SUPER_ADMIN"] },
      "A new sign-in screen.",
      "A welcome screen introduces LitRack v2 once, with a short tour of where things are. Read it in English or Filipino, and open any page straight from the tour.",
      "When you save, archive or delete something, the page shows the change right away instead of up to a minute later.",
      { text: "A Super Admin can reset every school's End-of-Term subjects to the defaults in one step.", roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    version: "1.19.1",
    date: "2026-09-15",
    title: "Pages load faster",
    announce: false,
    fixes: [
      "Pages open faster, especially dashboards. LITRACK now runs closer to its database and remembers dashboard totals for a short time instead of counting them again on every visit.",
    ],
  },
  {
    version: "1.19.0",
    date: "2026-09-15",
    title: "ARAL Profiling is back as its own page",
    announce: true,
    fixes: [
      { text: "ARAL Profiling is back in the side menu under ARAL Program. It lists your ARAL learners, shows whose profile is still pending, and has a Complete profile or Update profile button for each one.", roles: ["TEACHER", "SUPER_ADMIN"] },
      { text: "On your dashboard, the Pending Profiles card now opens ARAL Profiling on the learners who still need a profile.", roles: ["TEACHER", "SUPER_ADMIN"] },
      "The ARAL profile no longer asks how often a learner is absent or why. Weekly Attendance already records absences, so they are not counted twice. Answers saved before are kept.",
    ],
  },
  {
    version: "1.18.3",
    date: "2026-09-15",
    title: "Kindergarten gets the Grade 1 subject list",
    announce: false,
    fixes: [
      "The default End of Terms subjects for Kindergarten are now the same as Grade 1: Reading and Literacy, Language, Makabansa, GMRC and Math. A school gets them when a School Head presses Reset to default.",
    ],
  },
  {
    version: "1.18.2",
    date: "2026-09-15",
    title: "Default End of Terms subjects can be edited again",
    announce: true,
    fixes: [
      { text: "On Default Term Subjects, Add subject, Restore and the move up/down arrows work again. Before, they failed with an error.", roles: ["SUPER_ADMIN"] },
      "The default End of Terms subjects for Grades 1 to 10 now follow the new lists. Grade 1: Reading and Literacy, Language, Makabansa, GMRC and Math. Grade 2: English, Filipino, Math, GMRC and Makabansa. Grade 3 adds Science. Grades 4 to 10: Math, Science, English, Filipino, MAPEH, Araling Panlipunan, TLE and GMRC. A school gets them when a School Head presses Reset to default.",
    ],
  },
  {
    version: "1.18.1",
    date: "2026-09-15",
    title: "Teacher changes show up right away",
    announce: true,
    fixes: [
      { text: "On the Teachers page, a changed role, grade and section, deactivation or removal now shows the moment you save. You no longer wait minutes or hard-refresh the page.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      "School Heads' changes on the Teachers page save faster, because the page no longer loads twice after each save.",
    ],
  },
  {
    version: "1.18.0",
    date: "2026-09-15",
    title: "Shorter IP lists, a searchable tutor picker, and a new sidebar picture",
    announce: true,
    fixes: [
      { text: "The dashboard now lists only the top 5 schools with IP learners. Click View all to see every school.", roles: ["SUPER_ADMIN"] },
      { text: "The IP learners by group chart shows the 5 largest groups. Smaller groups are combined into Others, and View all lists every group.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "When you pick an ARAL tutor, you can search by name, and the list shows a scroll bar.", roles: ["TEACHER", "SCHOOL_HEAD", "SUPER_ADMIN"] },
      "The side menu now shows an \"Every Learner, Brighter Tomorrows\" picture below the last menu button.",
    ],
  },
  {
    version: "1.17.0",
    date: "2026-09-15",
    title: "Default term subjects, IP learner dashboards, and faster teacher updates",
    announce: true,
    fixes: [
      { text: "Super Admins can set the default End of Terms subjects for each grade. New schools and resets use these subjects.", roles: ["SUPER_ADMIN"] },
      { text: "School Heads have a new Reset to default button on the Term Subjects page. It resets every grade at once. Grades already entered are kept.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "The dashboard shows the average number of learners per active teacher: for every school on the Super Admin dashboard, and for your own school on the School Head dashboard.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "The dashboard now shows Indigenous Peoples (IP) learners: how many there are, the percentage of learners, a list, and a chart of IP groups.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      { text: "A deactivated or removed teacher now leaves the Teachers list the moment you click.", roles: ["SCHOOL_HEAD", "SUPER_ADMIN"] },
      "Re-importing Grade 1 and Grade 2 learners whose saved reading level uses the old levels no longer fails.",
    ],
  },
  {
    version: "1.16.0",
    date: "2026-09-15",
    title: "Grade 1 and Grade 2 reading levels match Grade 3, and teacher changes stick",
    announce: true,
    fixes: [
      "Grade 1 and Grade 2 reading levels now use the same levels as Grade 3. They still record Filipino only.",
      "Kinder reading levels are unchanged.",
      "On the Teachers page, a teacher's advisory no longer snaps back to the old value after you change it.",
      "A teacher you deactivate or remove no longer reappears in the list a moment later.",
      "A declined teacher you allow to register again now leaves the Declined list right away.",
      "The Teachers page has a new Refresh button that loads the latest teacher details without reloading the page.",
    ],
  },
  {
    version: "1.15.0",
    date: "2026-09-15",
    title: "School Heads can now set the subjects on End of Terms Reports",
    announce: true,
    fixes: [
      "School Heads have a new Term Subjects page where they can add, rename, reorder and remove the subjects on each grade's End of Terms sheet.",
      "Each grade can have its own list of subjects. Every grade starts with the same eight subjects as before.",
      "Removing a subject hides it from the sheet, the export, the reports and the general average. Grades already entered are kept and come back if the subject is restored.",
      "Renaming a subject keeps every grade already entered under it.",
      "End of Terms sheets and exports now show the subjects your School Head has set for your grade.",
    ],
  },
  {
    version: "1.14.0",
    date: "2026-09-14",
    title: "New reading levels for Kinder to Grade 2 and Senior High",
    announce: true,
    fixes: [
      "Kinder, Grade 1 and Grade 2 now record reading as Level 0 to Level 3: cannot name and sound letters, letter level, CV blending, and CVC blending.",
      "Grade 1 and Grade 2 are assessed in Filipino only, and their monthly reading is no longer marked incomplete for a missing English level.",
      "Grade 11 and Grade 12 choose from Independent Level, Instructional Level and Frustration Level.",
      "Writing is no longer asked for in monthly reading or on the learner form. Writing already saved is kept.",
      "Adding a learner now starts by choosing which of your advisory sections they join, with grade and section shown together.",
      "Learners can be enrolled up to age 70.",
      "Overweight is now a nutritional status option.",
      "Your dashboard shows the Pending Profiles count again.",
      "Learners with a reading level from before these changes can still be edited without re-assessing them.",
    ],
  },
  {
    version: "1.13.0",
    date: "2026-09-14",
    title: "Advising more than one section works properly",
    announce: true,
    fixes: [
      "If you advise sections in more than one grade, End of Terms Reports now asks which class you mean instead of always opening the first one. Every section you advise is listed, and you can switch between them from the sheet itself.",
      "If you advise two sections in the same grade, the sheet now names which one you are encoding, so grades can no longer land on the wrong class.",
      "The advisory setting is now called \"Multi-advisory\" everywhere, instead of \"Multi-grade\". Your sections do not have to be in the same grade level, and the old wording suggested they did.",
      "When you set up multi-advisory during profiling, each section now has its own grade picker, so you can pick a Grade 3 section and a Grade 4 section together.",
      "Learner Profiling has been taken out of the side menu, and the Complete Profiling and Update Profiling buttons, the profile status columns and the Pending Profiles card have gone with it. Nothing you have already saved was deleted.",
      "Weekly attendance, monthly reading level, ARAL enrolment and End of Terms Reports all work without an ARAL profile, and no longer ask you to fill one in first.",
      "Floating teachers keep their ARAL work. Only the class roster and the end-of-term sheet are closed to them, and both now say so in place.",
      "The suggestion list that appears when you mention someone in a message is now a proper button, so it reads correctly to a screen reader and matches the rest of the app.",
    ],
  },
  {
    version: "1.12.3",
    date: "2026-09-14",
    title: "Nightly backups fit the new hosting",
    announce: false,
    fixes: [
      "Automatic backups no longer include the activity log, which had grown large enough to stop a backup from being made at all.",
      "Restoring a backup no longer erases the activity log, so the record of who restored what survives the restore.",
    ],
  },
  {
    version: "1.12.2",
    date: "2026-09-14",
    title: "Error-record cleanup no longer waits on the backup",
    // Infrastructure only — see 1.12.1.
    announce: false,
    fixes: [
      "The daily cleanup of old error records now runs even when the nightly database backup cannot finish.",
    ],
  },
  {
    version: "1.12.1",
    date: "2026-09-13",
    title: "Scheduled backups and database routing restored",
    // Infrastructure only — nothing a teacher or School Head does changes, so
    // this must not interrupt anyone with an update modal.
    announce: false,
    fixes: [
      "Automatic nightly and weekly database backups run again. They stopped when the app moved to its new hosting and had not been running since.",
      "The app reaches the database over its fast pooled connection again, which had quietly fallen back to a slower route on the new hosting.",
    ],
  },
  {
    version: "1.12.0",
    date: "2026-09-13",
    title: "Recoverable learner archives and profiling",
    announce: true,
    fixes: [
      "Teachers now archive learners instead of deleting them, and can restore archived learners from the Learners page.",
      "Learners removed with the previous Delete control are visible in Archived learners and can be restored.",
      "Learner Profiling now has a dedicated Learners-page button and sidebar entry, with clearer Complete Profiling and Update Profiling actions.",
      "The former ARAL Dashboard is now named Learner Profiling throughout the teacher workspace.",
    ],
  },
  {
    version: "1.11.0",
    date: "2026-09-13",
    title: "Email support and faster conversations",
    announce: true,
    fixes: [
      {
        text: "Super Admins can send one email or separate private copies to multiple teachers, School Heads, or manually entered addresses from the Support workspace.",
        roles: ["SUPER_ADMIN"],
      },
      "Password-recovery messages now come from LITRACK Support and outgoing email includes the LITRACK logo and a clearer branded layout.",
      {
        text: "Existing support conversations open with their messages immediately instead of waiting on an extra opening step.",
        roles: ["SUPER_ADMIN"],
      },
      "The sign-in screen no longer fails to load under the local Turbopack development server.",
    ],
  },
  {
    version: "1.10.1",
    date: "2026-09-13",
    title: "Cloudflare can reach school data again",
    announce: true,
    fixes: [
      "LITRACK can connect to Supabase again after the move from Vercel to Cloudflare.",
    ],
  },
  {
    version: "1.10.0",
    date: "2026-09-12",
    title: "Support conversations now show real availability",
    announce: true,
    fixes: [
      {
        text: "Super Admins can work through school conversations and support tickets in a clearer two-pane support workspace.",
        roles: ["SUPER_ADMIN"],
      },
      "Teacher activity now appears as Online or Last online in private support conversations, without counting administrator impersonation as teacher activity.",
    ],
  },
  {
    version: "1.9.0",
    date: "2026-09-12",
    title: "A clearer account management workspace",
    announce: true,
    fixes: [
      {
        text: "Super Admins can see account totals, filter the directory, and work through account details in a clearer, more compact Accounts Management page.",
        roles: ["SUPER_ADMIN"],
      },
      "The account directory has a clearer responsive layout while keeping its existing password and troubleshooting actions.",
    ],
  },
  {
    version: "1.8.2",
    date: "2026-09-12",
    title: "Teacher roster filters and reliable term reports",
    announce: true,
    fixes: [
      "School Heads can filter the Teachers page by Non-DepEd ARAL Volunteer, Teacher, Floating, Multi advisory, or With advisory.",
      "Teachers with more than one advisory section can open End of Terms Reports from any of their advised grades without a Page not found error.",
    ],
  },
  {
    version: "1.8.1",
    date: "2026-09-12",
    title: "The account support update now appears after sign-in",
    announce: true,
    fixes: [
      "The account support update now appears in the one-time update notice after sign-in and stays available in release history after it is acknowledged.",
      {
        text: "Super Admins can find any teacher or School Head in the new Accounts console, inspect account status, reset credentials, and securely sign in as that account while troubleshooting.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "1.8.0",
    date: "2026-09-12",
    title: "Account support is now in one place",
    announce: false,
    fixes: [
      "School account support is now organized in one console, making it faster for administrators to find an account and resolve sign-in problems.",
      {
        text: "Super Admins can inspect account details, issue temporary passwords, and securely sign in as a teacher or School Head while troubleshooting.",
        roles: ["SUPER_ADMIN"],
      },
    ],
  },
  {
    version: "1.7.1",
    date: "2026-09-12",
    title: "Removing a teacher from a school now works",
    announce: true,
    fixes: [
      // Not restricted. These describe a screen only a Super Admin can open,
      // which is explicitly NOT a reason to restrict — see `ReleaseNote` above.
      // Neither note discloses a capability over anyone's own data: that an
      // administrator can remove an account is how the school already works,
      // and saying the button was broken tells a teacher nothing about
      // themselves they did not already know.
      "Removing a teacher or a learner from a school page works. The buttons have been there since the page was built, but every one of them failed with a reference code instead of removing anything — the page could not load the code behind its own forms.",
      "The Danger zone on a school page, and the database console, are fixed by the same change.",
    ],
  },
  {
    version: "1.7.0",
    date: "2026-09-12",
    title: "Removed teachers and learners now have a home, and a way out",
    announce: true,
    fixes: [
      {
        text: "Removed teachers and learners from every school now collect in one place, under Archive. You can put a row back, or delete it for good.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Restoring a teacher brings the record back but not the sign-in. The account cannot log in until a School Head sends a new invite, or the teacher registers again with their email. The screen says so before you restore, and again after.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Deleting for good says exactly what goes first — the attendance, assessments, grades and enrolments, counted. It is one row at a time, and it cannot be undone.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "Permanently deleting a teacher leaves every attendance mark, assessment and grade they recorded in place, but the name of who recorded it is blanked and cannot be recovered. The confirmation says this before you agree to it.",
        roles: ["SUPER_ADMIN"],
      },
      {
        text: "A removed teacher whose school was deleted can still be cleaned up from the Archive, rather than sitting there refusing to go.",
        roles: ["SUPER_ADMIN"],
      },
      "Restoring a learner now puts them back in the grade and section they hold today, instead of the ones they held when they were removed.",
    ],
  },
  // 1.2.0–1.6.0 were written on 2026-09-12, after the fact: these changes had
  // already shipped with no entry. One version per group, in the order each
  // group reached main.
  {
    version: "1.6.0",
    date: "2026-09-12",
    title: "ARAL grids: clear a row, save part of a month, reopen a window",
    announce: true,
    fixes: [
      "You can clear a row in the weekly attendance and monthly reading level grids. The row stays cleared when you press Save.",
      "The monthly reading level sheet now saves rows you have only partly filled, instead of refusing the whole page.",
      "Monthly reading levels can now have a deadline, 7 days after the month ends. It is not enforced for now.",
      "A closed week, month, or term can be reopened for entry. Your division admin arranges it, and you are told when your own entry window reopens.",
      {
        text: "The submissions console reopens a week, month, or term for one teacher or a whole school, for 1 to 90 days, and lists and revokes the unlocks in force.",
        roles: ["SUPER_ADMIN"],
      },
      "Teachers who advise more than one section now pick the grade and section when they add a learner.",
      "The search results, the report date range and the school year suggestion are keyboard- and touch-friendly buttons like the rest of the app.",
    ],
  },
  {
    version: "1.5.0",
    date: "2026-09-11",
    title: "Clearer errors, and a reference code when something breaks",
    announce: true,
    fixes: [
      "When sign-in fails, LITRACK now says what went wrong. When your session ends, it says why.",
      "Error pages show a reference code you can give to support. A missing page offers a way back, and pages you cannot open say so.",
      {
        text: "The error log is searchable by that reference code, on the admin console.",
        roles: ["SUPER_ADMIN"],
      },
      "Visitors no longer see server configuration details on the sign-in page.",
      "The link from the login page to the admin sign-in works reliably.",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-09-11",
    title: "Floating teachers and teachers who advise several sections",
    announce: true,
    fixes: [
      "Profiling asks once whether a teacher floats, advises one section, or advises several. The number of sections they may hold follows that answer.",
      "An ARAL Volunteer cannot hold an advisory section.",
      "School Heads can set a teacher's designation and advisory load, and see which sections a change unassigns before confirming.",
      "School Heads are told which sections have learners but no adviser.",
      "Removing a teacher frees their sections. The Teachers page lists the teachers who were removed.",
      "A floating teacher's class menus are closed, and say why.",
      "A teacher with no section can save their profile. A School Head can release sections a teacher holds past their limit.",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-09-11",
    title: "A one-voice assistant, and School Head password recovery",
    announce: true,
    fixes: [
      "The assistant now gives one answer, instead of replacing an answer while you read it. If it cannot answer, it says so and points you to your division admin.",
      {
        // Restricted: telling every School Head that their chosen password can
        // be read back is a privacy disclosure, and a changelog is the wrong
        // place for a person to learn it. The capability itself is audited, and
        // the runbook is where a head is told how their credential is handled.
        text: "A School Head's own password can be recovered from the school accounts console when they are locked out, rather than only reset. Restricted to Super Admins, rate limited, and every reveal writes an audit row naming who viewed it.",
        roles: ["SUPER_ADMIN"],
      },
      "The sidebar shows “LITRACK by Apache Spark” with the version, above your profile. The account menu no longer has a second Sign out.",
    ],
  },
  {
    version: "1.2.1",
    date: "2026-09-11",
    title: "Learner form fixes",
    announce: true,
    fixes: [
      "The ethnicity you pick on the learner form no longer snaps back to “Not specified”.",
      "The profile completion bar keeps up while you type.",
      "The ethnicity add and remove links are proper buttons, and dropdown options read correctly with a screen reader.",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-09-11",
    title: "Term windows each school can set",
    announce: true,
    fixes: [
      "A term can stay open for entry after its months end. School Heads set this for their own school.",
      "The grade sheet uses your school's own term deadline.",
    ],
  },
  {
    // The ten concerns raised alongside 1.0.0 — the spec calls them "the first
    // release notes", and this is the entry that announces itself. Minor, not
    // patch: several are features. Announced because they change what teachers
    // see on their ARAL pages and on the School Head's Teachers page.
    version: "1.1.0",
    date: "2026-09-11",
    title: "Up to three advisory sections, and clearer ARAL pages",
    announce: true,
    fixes: [
      "ARAL pages now list only the learners you are the designated ARAL tutor for. Learners in your class who have a different tutor stay on your Learners page.",
      "A teacher can now advise up to three sections. School Heads add and remove them on the Teachers page.",
      "A teacher without an advisory section can finish their profile by answering No to “Do you advise a classroom section?” They show as Floating on the Teachers page until one is assigned.",
      "School Heads can deactivate a grade level that was added by mistake, and restore it later. A grade that still has learners cannot be deactivated.",
      "An archived section no longer shows as a teacher's assignment.",
      "Weekly attendance and term grades have no editing deadline for now. Your division admin can switch deadlines back on.",
      "LITRACK now tells you what changed after an update. The version number at the bottom of the sidebar opens every release's notes.",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-09-10",
    title: "LITRACK 1.0",
    announce: false,
    fixes: [
      "First numbered release. Everything the app does today, gathered under one version number.",
    ],
  },
];

/** The version the running app reports. Mirrored in `package.json`. */
export const APP_VERSION = RELEASES[0].version;

/**
 * Compare two semver strings numerically.
 *
 * Written out rather than pulled from a library because string comparison gets
 * this wrong in a way that looks right: `"1.0.10" < "1.0.9"` as strings, so a
 * tenth patch would sort behind the ninth and the modal would stop firing.
 *
 * Returns negative when `a` is older, positive when `a` is newer, 0 when equal.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * The notes in a release this reader may see, in order.
 *
 * The single door to `release.fixes`. A bare-string note is for everybody; an
 * object note reaches only the roles it names. A reader whose role is unknown
 * (`null` — nothing signed in, or a role this list does not name) sees only the
 * unrestricted notes, which is the safe direction: a restricted note is
 * restricted because reading it discloses something.
 */
export function visibleFixes(
  release: Release,
  role: ReleaseAudience | null
): string[] {
  return release.fixes
    .filter((fix) => typeof fix === "string" || (role !== null && fix.roles.includes(role)))
    .map((fix) => (typeof fix === "string" ? fix : fix.text));
}

/** The release the app is currently running. */
export function latestRelease(): Release {
  return RELEASES[0];
}

/**
 * The releases to show a user whose last acknowledged version is `lastSeen`,
 * newest first. Several versions can ship between two sign-ins, and the modal
 * lists every one of them once rather than only the newest.
 *
 * - Already on the current version: nothing.
 * - Never acknowledged one (`null`), a version this list does not know, or a
 *   version newer than the head (a rollback): the current release only. A new
 *   account does not need the whole history; that lives at /releases.
 * - Otherwise: every announcing release newer than `lastSeen`.
 *
 * Takes the list as a parameter so tests can pin the rules without depending on
 * the committed history.
 */
export function unseenReleases(
  lastSeen: string | null,
  releases: readonly Release[] = RELEASES
): Release[] {
  const head = releases[0];
  if (lastSeen === head.version) return [];
  const seen = lastSeen ?? "";
  const known = releases.some((r) => r.version === seen);
  if (!known || compareVersions(seen, head.version) > 0) {
    return head.announce ? [head] : [];
  }
  return releases.filter(
    (r) => r.announce && compareVersions(r.version, seen) > 0
  );
}

/**
 * The landmark release to welcome this user to, or null.
 *
 * Unlike `unseenReleases`, a brand-new account (`null`) is welcomed even after
 * later patches ship: the welcome is once per account, not once per head. Only
 * an acknowledgement of this version or a later one retires it.
 */
export function welcomeRelease(
  lastSeen: string | null,
  releases: readonly Release[] = RELEASES
): Release | null {
  const landmark = releases.find((r) => r.welcome);
  if (!landmark) return null;
  if (lastSeen !== null && compareVersions(lastSeen, landmark.version) >= 0) {
    return null;
  }
  return landmark;
}

/** The welcome cards this reader may see, in order. */
export function visibleHighlights(
  welcome: ReleaseWelcome,
  role: ReleaseAudience | null
): ReleaseHighlight[] {
  return welcome.highlights.filter((h) => forReader(h.roles, role));
}

/** The tour steps this reader may see, in order. */
export function visibleGuide(
  welcome: ReleaseWelcome,
  role: ReleaseAudience | null
): ReleaseGuideStep[] {
  return welcome.guide.filter((step) => forReader(step.roles, role));
}

function forReader(
  roles: readonly ReleaseAudience[] | undefined,
  role: ReleaseAudience | null
): boolean {
  return !roles || (role !== null && roles.includes(role));
}
