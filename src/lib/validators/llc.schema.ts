import { z } from "zod";
import { LLC_FEEDBACK_MAX_WORDS, LLC_FEEDBACK_MIN_WORDS, countWords } from "@/lib/terms/llc";
import { TERM_PERIODS } from "@/lib/terms/windows";

const id = z.string().min(1, "Invalid input");

export const assignSubjectSchema = z.object({
  termSubjectId: id,
  /** Null clears the assignment. */
  teacherId: id.nullable(),
});

/** One percent per competency of the term's list; the server checks the list. */
export const saveLlcReportSchema = z.object({
  termSubjectId: id,
  sectionId: id,
  term: z.enum(TERM_PERIODS),
  items: z
    .array(
      z.object({
        competency: z.string().trim().min(1).max(500),
        percent: z
          .number({ invalid_type_error: "Enter a whole number from 0 to 100" })
          .int("Enter a whole number from 0 to 100")
          .min(0, "Enter a whole number from 0 to 100")
          .max(100, "Enter a whole number from 0 to 100"),
      })
    )
    .min(1, "The competency list is missing")
    .max(200, "The competency list is too long"),
});

/** One feedback answer: 10 to 100 words. */
export const feedbackAnswer = (required: string) =>
  z
    .string()
    .trim()
    .min(1, required)
    .max(2000, `Use ${LLC_FEEDBACK_MAX_WORDS} words or fewer`)
    .superRefine((value, ctx) => {
      const n = countWords(value);
      if (n > 0 && n < LLC_FEEDBACK_MIN_WORDS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Write at least ${LLC_FEEDBACK_MIN_WORDS} words (now ${n})`,
        });
      } else if (n > LLC_FEEDBACK_MAX_WORDS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Use ${LLC_FEEDBACK_MAX_WORDS} words or fewer (now ${n})`,
        });
      }
    });

const feedbackFields = {
  hardest: feedbackAnswer("Name the hardest competencies and explain them"),
  practices: feedbackAnswer("Describe the practices you used to resolve them"),
};

export const llcFeedbackFormSchema = z.object(feedbackFields);

export const saveLlcFeedbackSchema = z.object({
  termSubjectId: id,
  term: z.enum(TERM_PERIODS),
  ...feedbackFields,
});
