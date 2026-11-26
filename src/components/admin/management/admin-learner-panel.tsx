"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { UserAvatar } from "@/components/user-avatar";
import { AdminLearnerEditButton } from "@/components/admin/management/admin-learner-edit";
import { ProgramBadges } from "@/components/admin/management/learners-directory";
import { getAdminLearnerProfile, type AdminLearnerProfile } from "@/lib/actions/admin-learner";
import { callAction } from "@/lib/ui/call-action";
import { formatLocalDateKey } from "@/lib/date-keys";
import {
  GENDER_LABELS,
  GRADE_LEVEL_LABELS,
  NUTRITIONAL_STATUS_LABELS,
  PARENT_EDUCATION_LABELS,
  formatEthnicities,
  readingProfileLabelsForGradeType,
} from "@/lib/constants/enum-labels";
import type { LearnerHubRow } from "@/lib/admin/management";

const ENROLLMENT_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  COMPLETED: "Completed",
  TRANSFERRED: "Transferred",
  ARCHIVED: "Archived",
};

/** A label from one of the enum label maps; the form defaults type the key as a plain string. */
function labelOf(map: Record<string, string>, key: string | null | undefined): string {
  return key ? (map[key] ?? key) : "—";
}

function gradeLabel(type: string): string {
  return GRADE_LEVEL_LABELS[type as keyof typeof GRADE_LEVEL_LABELS] ?? type;
}

/** Loads the picked learner's full profile; `reload` re-reads it after an edit. */
function useLearnerProfile(learnerId: string) {
  const [profile, setProfile] = useState<AdminLearnerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clears the error before each re-read (another learner picked, or saved); the fetch result is what populates state
    setError(null);
    callAction(() => getAdminLearnerProfile(learnerId))
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) setError(res.error);
        else setProfile(res.data);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load this learner. Try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [learnerId, version]);

  return { profile, error, reload: () => setVersion((v) => v + 1) };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </>
  );
}

/**
 * The picked learner's whole profile in the side panel (owner decision
 * 2026-11-26): no trip to a separate page. The list row's facts show at once;
 * the rest, Edit and the enrollment history arrive with one read.
 */
export function AdminLearnerPanel({ row }: { row: LearnerHubRow }) {
  const { profile, error, reload } = useLearnerProfile(row.id);
  const readingLabels = profile ? readingProfileLabelsForGradeType(profile.gradeType) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={row.fullName} avatarPath={null} size={56} variant="full" />
        <div className="min-w-0 space-y-0.5">
          <h2 className="truncate text-base font-semibold">{row.fullName}</h2>
          <p className="truncate text-sm text-muted-foreground">
            {row.gradeLabel}
            {row.sectionName ? ` · ${row.sectionName}` : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <ProgramBadges row={row} />
        {row.archived ? <Badge variant="outline">Removed</Badge> : null}
      </div>
      {profile ? (
        <AdminLearnerEditButton
          learnerName={profile.fullName}
          gradeLevelId={profile.gradeLevelId}
          gradeType={profile.gradeType}
          placement={{ gradeLabel: gradeLabel(profile.gradeType), sectionName: profile.sectionName }}
          defaultValues={profile.form}
          onSaved={reload}
        />
      ) : null}
      <Separator />

      <section className="space-y-2 text-sm">
        <h3 className="font-semibold text-foreground">Profile</h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-muted-foreground">
          <Field label="Sex">{GENDER_LABELS[row.gender]}</Field>
          <Field label="School">
            {row.school.name}
            {profile?.school.district ? (
              <span className="block text-xs text-muted-foreground">{profile.school.district}</span>
            ) : null}
          </Field>
          <Field label="Grade">{row.gradeLabel}</Field>
          <Field label="Section">{row.sectionName ?? "—"}</Field>
          {profile && readingLabels ? (
            <>
              <Field label="Age">{profile.form.age}</Field>
              <Field label="Adviser">{profile.adviserName ?? "—"}</Field>
              <Field label="ARAL tutor">
                {profile.isAralLearner ? (profile.aralTutorName ?? "—") : "Not in ARAL"}
              </Field>
              <Field label="Ethnicity">
                {formatEthnicities(
                  profile.form.ethnicity ?? null,
                  profile.form.ethnicityOther ?? null,
                  profile.form.secondaryEthnicity ?? null,
                  profile.form.secondaryEthnicityOther ?? null
                )}
              </Field>
              <Field label="Nutritional status">
                {labelOf(NUTRITIONAL_STATUS_LABELS, profile.form.nutritionalStatus)}
              </Field>
              <Field label="English reading">
                {profile.form.englishReadingProfile ? readingLabels[profile.form.englishReadingProfile] : "—"}
              </Field>
              <Field label="Filipino reading">
                {profile.form.filipinoReadingProfile ? readingLabels[profile.form.filipinoReadingProfile] : "—"}
              </Field>
              <Field label="4Ps beneficiary">
                {profile.form.governmentBenefits?.includes("FOUR_PS") ? "Yes" : "No"}
              </Field>
              <Field label="Parent education">
                {labelOf(PARENT_EDUCATION_LABELS, profile.form.parentEducation)}
              </Field>
            </>
          ) : null}
        </dl>
      </section>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : !profile ? (
        <div className="flex items-center justify-center py-6 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden />
          <span className="sr-only">Loading the learner&apos;s profile</span>
        </div>
      ) : (
        <>
          <Separator />
          <section className="space-y-2 text-sm">
            <h3 className="font-semibold text-foreground">Enrollment history</h3>
            {profile.enrollments.length === 0 ? (
              <p className="text-muted-foreground">Not enrolled in any school year yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {profile.enrollments.map((e) => (
                  <li key={e.id} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium tabular-nums text-foreground">{e.schoolYear}</span>
                      {e.status === "ACTIVE" ? (
                        <Badge>Active</Badge>
                      ) : (
                        <Badge variant="secondary">{ENROLLMENT_STATUS_LABELS[e.status] ?? e.status}</Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground">
                      {gradeLabel(e.gradeType)}
                      {e.sectionName ? ` · ${e.sectionName}` : ""}
                      {e.teacherName ? ` · ${e.teacherName}` : ""}
                    </p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {formatLocalDateKey(new Date(e.enrolledAt))}
                      {" – "}
                      {e.endedAt ? formatLocalDateKey(new Date(e.endedAt)) : "now"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
