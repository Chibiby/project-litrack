"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { FieldRadioGroup, FieldCheckboxList } from "./profile-shared";
import {
  LETTER_RECOGNITION_LABELS,
  LETTER_SOUND_LABELS,
  WORD_RECOGNITION_LABELS,
  HOME_LITERACY_LABELS,
  PARENTAL_SUPPORT_LABELS,
  CLASSROOM_ENV_LABELS,
  LANGUAGE_CONSIDERATION_LABELS,
  INTERVENTION_LABELS,
  FURTHER_ASSESSMENT_LABELS,
  toOptions,
} from "@/lib/constants/enum-labels";
import { saveAralProfile } from "@/lib/actions/aral";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";

type Defaults = Partial<{
  letterRecognition: string;
  letterSoundCorrespondence: string;
  wordRecognition: string;
  homeLiteracyEnvironment: string;
  parentalSupport: string;
  classroomEnvironment: string;
  languageConsiderations: string[];
  suggestedInterventions: string[];
  lsenObservations: string | null;
  furtherAssessment: string[];
  furtherAssessmentOther: string | null;
}>;

export type AralProfileDefaults = Defaults;

/**
 * Sections C to E of the ARAL profile. On its own page it goes back after a
 * save; inside the ARAL Profiling preview (`onSaved`) it stays put and the
 * list refreshes. `readOnly` (Super Admin view) shows the answers without
 * the buttons.
 */
export function AralUpdateForm({
  learnerId,
  defaultValues = {},
  onSaved,
  onCancel,
  readOnly = false,
  compact = false,
}: {
  learnerId: string;
  defaultValues?: Defaults;
  onSaved?: () => void;
  onCancel?: () => void;
  readOnly?: boolean;
  /** The narrow preview panel: tighter section cards and a sticky save bar. */
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [interventions, setInterventions] = useState<string[]>(
    defaultValues.suggestedInterventions ?? []
  );
  const [further, setFurther] = useState<string[]>(defaultValues.furtherAssessment ?? []);

  const showLsen = interventions.includes("LSEN_OTHER");
  const showFurtherOther = further.includes("OTHER");
  const interventionOptions = useMemo(() => toOptions(INTERVENTION_LABELS), []);
  const furtherOptions = useMemo(() => toOptions(FURTHER_ASSESSMENT_LABELS), []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("learnerId", learnerId);
        if (!showLsen) fd.delete("lsenObservations");
        if (!showFurtherOther) fd.delete("furtherAssessmentOther");
        startTransition(async () => {
          const toastId = toast.loading("Saving ARAL profile…");
          const res = await callAction(() => saveAralProfile(fd));
          if (res.ok) {
            toast.success("ARAL profile saved", { id: toastId });
            if (onSaved) {
              onSaved();
              router.refresh();
            } else {
              router.back();
            }
          } else {
            toastFailure(res, { id: toastId });
          }
        });
      }}
      className={compact ? "space-y-4 [&_.aral-section>div:first-child]:px-4 [&_.aral-section>div:first-child]:pt-4 [&_.aral-section>div:last-child]:px-4 [&_.aral-section>div:last-child]:pb-4" : "space-y-6"}
    >
      <fieldset disabled={readOnly || pending} className="contents">
      <Card className="aral-section">
        <CardHeader><CardTitle className="text-base">C. Reading Behavior (Letter-to-Word Level)</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          {/* No absenteeism questions: Weekly Attendance already records every absence. */}
          <div>
            <p className="text-sm font-medium mb-2">Letter Recognition *</p>
            <FieldRadioGroup name="letterRecognition" options={toOptions(LETTER_RECOGNITION_LABELS)} defaultValue={defaultValues.letterRecognition} />
          </div>
          <Separator />
          <div>
            <p className="text-sm font-medium mb-2">Letter–Sound Correspondence *</p>
            <FieldRadioGroup name="letterSoundCorrespondence" options={toOptions(LETTER_SOUND_LABELS)} defaultValue={defaultValues.letterSoundCorrespondence} />
          </div>
          <Separator />
          <div>
            <p className="text-sm font-medium mb-2">Word Recognition *</p>
            <FieldRadioGroup name="wordRecognition" options={toOptions(WORD_RECOGNITION_LABELS)} defaultValue={defaultValues.wordRecognition} />
          </div>
        </CardContent>
      </Card>

      <Card className="aral-section">
        <CardHeader><CardTitle className="text-base">D. External Factors Affecting Reading Progress</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          <div>
            <p className="text-sm font-medium mb-2">Home Literacy Environment *</p>
            <FieldRadioGroup name="homeLiteracyEnvironment" options={toOptions(HOME_LITERACY_LABELS)} defaultValue={defaultValues.homeLiteracyEnvironment} />
          </div>
          <Separator />
          <div>
            <p className="text-sm font-medium mb-2">Parental Support *</p>
            <FieldRadioGroup name="parentalSupport" options={toOptions(PARENTAL_SUPPORT_LABELS)} defaultValue={defaultValues.parentalSupport} />
          </div>
          <Separator />
          <div>
            <p className="text-sm font-medium mb-2">Classroom Learning Environment *</p>
            <FieldRadioGroup name="classroomEnvironment" options={toOptions(CLASSROOM_ENV_LABELS)} defaultValue={defaultValues.classroomEnvironment} />
          </div>
          <Separator />
          <div>
            <p className="text-sm font-medium mb-2">Language Considerations</p>
            <FieldCheckboxList name="languageConsiderations" options={toOptions(LANGUAGE_CONSIDERATION_LABELS)} defaultValues={defaultValues.languageConsiderations ?? []} />
          </div>
        </CardContent>
      </Card>

      <Card className="aral-section">
        <CardHeader><CardTitle className="text-base">E. Suggested Interventions and Recommendations</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          <div>
            <p className="text-sm font-medium mb-2">Suggested Reading Interventions</p>
            <div className="space-y-2 max-lg:space-y-0.5">
              {interventionOptions.map((opt) => (
                <label key={opt.value} className="flex items-start gap-3 cursor-pointer max-lg:-mx-2 max-lg:min-h-10 max-lg:rounded-md max-lg:px-2 max-lg:py-2 max-lg:active:bg-muted/60">
                  <input
                    type="checkbox"
                    name="suggestedInterventions[]"
                    value={opt.value}
                    checked={interventions.includes(opt.value)}
                    onChange={(e) => {
                      setInterventions((prev) =>
                        e.target.checked
                          ? [...prev, opt.value]
                          : prev.filter((v) => v !== opt.value)
                      );
                    }}
                    className="mt-0.5 h-4 w-4 accent-primary max-lg:mt-0 max-lg:size-5 max-lg:shrink-0"
                  />
                  <span className="text-sm leading-tight">{opt.label}</span>
                </label>
              ))}
            </div>
            {showLsen ? (
              <div className="mt-3 space-y-1">
                <Label htmlFor="lsenObservations">Specify LSEN observations *</Label>
                <Textarea
                  id="lsenObservations"
                  name="lsenObservations"
                  required
                  defaultValue={defaultValues.lsenObservations ?? ""}
                />
              </div>
            ) : null}
          </div>
          <Separator />
          <div>
            <p className="text-sm font-medium mb-2">Recommendation for Further Assessment</p>
            <div className="space-y-2 max-lg:space-y-0.5">
              {furtherOptions.map((opt) => (
                <label key={opt.value} className="flex items-start gap-3 cursor-pointer max-lg:-mx-2 max-lg:min-h-10 max-lg:rounded-md max-lg:px-2 max-lg:py-2 max-lg:active:bg-muted/60">
                  <input
                    type="checkbox"
                    name="furtherAssessment[]"
                    value={opt.value}
                    checked={further.includes(opt.value)}
                    onChange={(e) => {
                      setFurther((prev) =>
                        e.target.checked
                          ? [...prev, opt.value]
                          : prev.filter((v) => v !== opt.value)
                      );
                    }}
                    className="mt-0.5 h-4 w-4 accent-primary max-lg:mt-0 max-lg:size-5 max-lg:shrink-0"
                  />
                  <span className="text-sm leading-tight">{opt.label}</span>
                </label>
              ))}
            </div>
            {showFurtherOther ? (
              <div className="mt-3 space-y-1">
                <Label htmlFor="furtherAssessmentOther">Specify assessment *</Label>
                <Input
                  id="furtherAssessmentOther"
                  name="furtherAssessmentOther"
                  required
                  defaultValue={defaultValues.furtherAssessmentOther ?? ""}
                />
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      </fieldset>
      {readOnly ? null : (
        <div
          className={
            compact
              ? // Flush with the panel edges: the phone sheet pads 24px (bg-background),
              // the desktop panel 16px (bg-card).
              "sticky -bottom-6 -mx-6 -mb-6 flex gap-2 border-t border-border/60 bg-background px-6 pb-6 pt-3 lg:-bottom-4 lg:-mx-4 lg:-mb-4 lg:rounded-b-lg lg:bg-card lg:px-4 lg:pb-4"
              : "flex gap-2"
          }
        >
          <Button type="submit" loading={pending} loadingText="Saving…">
            Save ARAL profile
          </Button>
          <Button type="button" variant="outline" onClick={() => (onCancel ? onCancel() : router.back())}>
            Cancel
          </Button>
        </div>
      )}
    </form>
  );
}
