"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  endDemoSession,
  prepareTestLab,
  resetDemoData,
  startDemoSession,
} from "@/lib/actions/demo";
import { impersonateUser, startTestLabSession } from "@/lib/actions/accounts";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import { RESET_DEMO_CONFIRMATION } from "@/lib/validators/demo.schema";
import type { TestLabChecklistItem } from "@/lib/test-lab/checklist";
import { GRADE_TEACHERS, type TestLabPersona } from "@/lib/test-lab/personas";
import { TestLabChecklist } from "@/components/admin/test-lab/checklist";
import { TestLabClaritySwitch } from "@/components/clarity/test-lab-clarity-switch";

export type TestLabPageData = {
  status: {
    demoSchoolExists: boolean;
    prepared: boolean;
    /** Epoch ms this browser's demo session ends, or null when there is none. */
    demoSessionExpiresAt: number | null;
  };
  checklist: TestLabChecklistItem[];
  /**
   * Live, active district admins, by username. Real accounts: the demo school
   * is outside every district scope, so there is no demo district admin.
   */
  districtAdmins: { id: string; label: string; districts: string[] }[];
};

type StartButton = { persona: TestLabPersona; label: string; detail: string };

/**
 * Every demo account, grouped by where it is in its life: signed up and
 * working, or still on a page a finished account never sees again.
 */
const START_GROUPS: { title: string; buttons: StartButton[] }[] = [
  {
    title: "Working accounts",
    buttons: [
      { persona: "head", label: "School Head", detail: "Runs the demo school." },
      {
        persona: "head-2",
        label: "School Head 2",
        detail: "Runs [demo school 2], where demo school 1 sends transfers. Accept them here.",
      },
      { persona: "teacher", label: "Multi-advisory Teacher", detail: "Advises Kinder-A and Grade 1-A, and tutors ARAL." },
      { persona: "teacher-single", label: "Single-advisory Teacher", detail: "Advises Grade 2-A." },
      { persona: "teacher-floating", label: "Floating Teacher", detail: "DepEd teacher with no advisory section, ARAL tutor only." },
      { persona: "teacher-volunteer", label: "Non-DepEd ARAL Volunteer", detail: "ARAL tutor only, not a DepEd employee." },
      { persona: "district", label: "Demo District Admin", detail: "Sees the demo district's schools." },
    ],
  },
  {
    title: "Accounts still signing up",
    buttons: [
      { persona: "pending-teacher", label: "Pending Teacher", detail: "Registered, waiting for the School Head to approve." },
      { persona: "teacher-unprofiled", label: "Approved Teacher, profiling not done", detail: "Approved, opens the profiling wizard first." },
      { persona: "volunteer-unprofiled", label: "ARAL Volunteer, profiling not done", detail: "Signed up as a Non-DepEd ARAL Volunteer, approved, opens profiling first." },
    ],
  },
];

/** One adviser per grade, Kinder to Grade 10, built from `GRADE_TEACHERS`. */
const GRADE_ADVISER_BUTTONS: StartButton[] = GRADE_TEACHERS.map((g) => {
  const section = `${g.label}-${g.sectionName}`;
  return {
    persona: g.persona,
    label: `${g.label} Adviser`,
    // Grade 2's adviser is the single-advisory teacher, whose roster is the original eight.
    detail:
      g.persona === "teacher-single"
        ? `Single-advisory teacher. Advises ${section}. 8 learners.`
        : `Advises ${section}. 5 learners.`,
  };
});

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return <Badge variant={ok ? "default" : "outline"}>{label}</Badge>;
}

/**
 * Super Admin Page Test Lab (docs/test-lab-spec.md, T7).
 *
 * Signs the admin into demo accounts inside `[demo school 1]` — saves are
 * real, but they land only in that one demo school, never a real one.
 */
export function TestLabClient({ data }: { data: TestLabPageData }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [startPending, startStartTransition] = useTransition();
  const [confirm, setConfirm] = useState("");
  const [resetOpen, setResetOpen] = useState(false);

  function prepare() {
    startTransition(async () => {
      const res = await callAction(() => prepareTestLab());
      if (res && !res.ok) {
        toastFailure(res);
        return;
      }
      toast.success("Test data is ready.");
      router.refresh();
    });
  }

  function reset() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("confirm", confirm);
      const res = await callAction(() => resetDemoData(fd));
      if (!res.ok) {
        toastFailure(res);
        return;
      }
      setConfirm("");
      setResetOpen(false);
      toast.success("Test data reset. Prepare it again before starting a session.");
      router.refresh();
    });
  }

  const demoSessionActive = data.status.demoSessionExpiresAt !== null;

  /**
   * Open the demo school on the ordinary login page, in a new tab.
   *
   * Different from the persona buttons below, and deliberately kept beside
   * them: those sign the admin straight in as a demo account, while this one
   * reveals the demo district and school in the login dropdowns so the sign-in
   * itself can be walked through — the part a training recording has to show.
   * Nobody else's login page changes.
   */
  function openDemoSession() {
    startTransition(async () => {
      const res = await callAction(() => startDemoSession());
      if (!res.ok) {
        toastFailure(res);
        return;
      }
      window.open("/login", "_blank", "noopener");
      toast.success("Demo session open. The demo school is on the login page, for you only.");
      router.refresh();
    });
  }

  function closeDemoSession() {
    startTransition(async () => {
      const res = await callAction(() => endDemoSession());
      if (!res.ok) {
        toastFailure(res);
        return;
      }
      toast.success("Demo session ended. The demo school is hidden again.");
      router.refresh();
    });
  }

  const [districtAdminId, setDistrictAdminId] = useState(data.districtAdmins[0]?.id ?? "");

  /**
   * Same action as User Accounts "Sign in as": a real district admin's session,
   * so the district portal shows real district data and saves are real.
   */
  function startDistrictAdmin() {
    if (!districtAdminId) return;
    startStartTransition(async () => {
      const fd = new FormData();
      fd.set("userId", districtAdminId);
      // "Return to admin" comes back here, not to the accounts console.
      fd.set("returnTo", "test-lab");
      const res = await callAction(() => impersonateUser(fd));
      // Success redirects away, so only a failure returns here.
      if (res && !res.ok) toastFailure(res);
    });
  }

  function start(persona: TestLabPersona) {
    startStartTransition(async () => {
      const fd = new FormData();
      fd.set("persona", persona);
      const res = await callAction(() => startTestLabSession(fd));
      // Success redirects away, so only a failure returns here.
      if (res && !res.ok) toastFailure(res);
    });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-primary" aria-hidden />
            What Page Test Lab does
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Page Test Lab signs you in as demo School Head, Teacher and District Admin accounts in{" "}
            <span className="font-medium text-foreground">[demo school 1]</span> so you can open
            every page as they would see it, without creating a login or using a real person&rsquo;s
            account.
          </p>
          <p>
            Changes you make while signed in this way are saved, but only inside the demo school —
            they never touch a real school&rsquo;s data. Profile, password and email forms only
            preview what they would do; nothing is actually changed on those.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <StatusBadge ok={data.status.demoSchoolExists} label="Demo school" />
            <StatusBadge ok={data.status.prepared} label="Test data prepared" />
            <StatusBadge ok={demoSessionActive} label="Demo session on" />
          </div>
          <p className="text-sm text-muted-foreground">
            {demoSessionActive
              ? "A demo session is open in this browser: the demo district and school appear on the login page for you, and for nobody else. Signing out anywhere in this browser ends it."
              : "The demo school is hidden from the login page for everyone. Open a demo session to make it selectable in this browser only — the persona buttons below work either way."}
          </p>

          <div className="flex flex-wrap gap-2">
            {data.status.demoSchoolExists ? (
              demoSessionActive ? (
                <Button type="button" variant="secondary" onClick={closeDemoSession}>
                  End demo session
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={openDemoSession}>
                  Open demo session
                </Button>
              )
            ) : null}
            {!data.status.demoSchoolExists ? (
              <Button asChild>
                <Link href="/admin/settings/demo">Create demo data</Link>
              </Button>
            ) : null}
            {data.status.demoSchoolExists && !data.status.prepared ? (
              <Button type="button" onClick={prepare} loading={pending} loadingText="Preparing…">
                Prepare test data
              </Button>
            ) : null}
            {data.status.demoSchoolExists ? (
              <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="outline">
                    Reset test data
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden />
                      Reset test data
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently deletes every demo school and everything recorded under
                      them — grades, sections, teacher accounts and learners — then rebuilds{" "}
                      <span className="font-medium text-foreground">[demo school 1]</span> empty.
                      After reset, test data must be prepared again before starting a session. It
                      cannot be undone, and it touches no real school.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <div className="space-y-1.5">
                    <Label htmlFor="test-lab-reset-confirm">
                      Type <span className="font-mono">{RESET_DEMO_CONFIRMATION}</span> to confirm
                    </Label>
                    <Input
                      id="test-lab-reset-confirm"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      autoComplete="off"
                      placeholder={RESET_DEMO_CONFIRMATION}
                    />
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setConfirm("")}>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={(e) => {
                        if (confirm.trim() !== RESET_DEMO_CONFIRMATION || pending) {
                          e.preventDefault();
                          return;
                        }
                        reset();
                      }}
                      disabled={confirm.trim() !== RESET_DEMO_CONFIRMATION || pending}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Reset test data
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Start a session</CardTitle>
        </CardHeader>
        <CardContent>
          {!data.status.prepared ? (
            <p className="text-sm text-muted-foreground">
              Prepare test data above before starting a session.
            </p>
          ) : (
            <div className="space-y-5">
              <TestLabClaritySwitch />
              {START_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {group.title}
                  </p>
                  <ul className="divide-y divide-border/60 rounded-lg border border-border">
                    {group.buttons.map((b) => (
                      <li key={b.persona} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                        <div className="min-w-0 flex-1 basis-56">
                          <p className="text-sm font-medium text-foreground">{b.label}</p>
                          <p className="text-xs text-muted-foreground">{b.detail}</p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          loading={startPending}
                          onClick={() => start(b.persona)}
                          aria-label={`Open as ${b.label}`}
                        >
                          Open
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Grade advisers
                </p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {GRADE_ADVISER_BUTTONS.map((b) => (
                    <li
                      key={b.persona}
                      className="flex items-center gap-3 rounded-lg border border-border px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">{b.label}</p>
                        <p className="text-xs text-muted-foreground">{b.detail}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        loading={startPending}
                        onClick={() => start(b.persona)}
                        aria-label={`Open as ${b.label}`}
                      >
                        Open
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            District portal
            <Badge variant="outline" className="border-warning-400 text-warning-900 dark:text-warning-300">
              Real district data
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            For demo data only, open &ldquo;Demo District Admin&rdquo; above. This signs you in as a{" "}
            <span className="font-medium text-foreground">real district admin</span>. You see
            their real schools and figures, and anything you change is saved for real and recorded
            against their account. &ldquo;Return to admin&rdquo; in the banner brings you back here.
          </p>
          {data.districtAdmins.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active district admin accounts.</p>
          ) : (
            <div className="flex min-w-0 flex-wrap items-end gap-2">
              <div className="min-w-0 max-w-full space-y-1.5">
                <Label htmlFor="test-lab-district-admin">District admin</Label>
                <select
                  id="test-lab-district-admin"
                  value={districtAdminId}
                  onChange={(e) => setDistrictAdminId(e.target.value)}
                  className="h-9 w-full min-w-0 max-w-full truncate rounded-md border border-input bg-background px-3 text-sm lg:w-auto lg:max-w-none"
                >
                  {data.districtAdmins.map((da) => (
                    <option key={da.id} value={da.id}>
                      {da.districts.length > 0
                        ? `${da.label} (${da.districts.join(", ")})`
                        : `${da.label} (no districts)`}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="button"
                variant="secondary"
                loading={startPending}
                disabled={!districtAdminId}
                onClick={startDistrictAdmin}
              >
                Open as District Admin
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <div>
        <h2 className="mb-3 text-base font-semibold text-foreground">Checklist</h2>
        <TestLabChecklist items={data.checklist} />
      </div>
    </div>
  );
}
