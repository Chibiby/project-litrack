import { z } from "zod";
import { MAX_LLC_ITEMS, MAX_LLC_TESTED } from "@/lib/terms/llc";
import { TERM_PERIODS } from "@/lib/terms/windows";

const id = z.string().min(1, "Invalid input");

export const assignSubjectSchema = z.object({
  termSubjectId: id,
  /** Null clears the assignment. */
  teacherId: id.nullable(),
});

/** Form inputs hold strings; an empty one is a missing number, not zero. */
const wholeNumber = (required: string, min: number, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : Number(v)) : v),
    z
      .number({ required_error: required, invalid_type_error: "Enter a whole number" })
      .int("Enter a whole number")
      .min(min, `Enter ${min} or more`)
      .max(max, `Enter ${max} or fewer`)
  );

const text = (required: string) =>
  z.string().trim().min(1, required).max(500, "Use 500 characters or fewer");

const fields = {
  tested: wholeNumber("Enter how many learners were tested", 1, MAX_LLC_TESTED),
  items: z
    .array(
      z.object({
        competency: text("Enter the competency"),
        correct: wholeNumber("Enter how many learners got it", 0, MAX_LLC_TESTED),
        plan: text("Enter the planned help"),
      })
    )
    .min(1, "Add at least one competency")
    .max(MAX_LLC_ITEMS, `List at most ${MAX_LLC_ITEMS} competencies`),
};

function correctWithinTested(
  value: { tested: number; items: { correct: number }[] },
  ctx: z.RefinementCtx
) {
  value.items.forEach((item, i) => {
    if (item.correct > value.tested) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["items", i, "correct"],
        message: "Cannot be more than the learners tested",
      });
    }
  });
}

export const llcFormSchema = z.object(fields).superRefine(correctWithinTested);

export const saveLlcReportSchema = z
  .object({ termSubjectId: id, sectionId: id, term: z.enum(TERM_PERIODS), ...fields })
  .superRefine(correctWithinTested);
