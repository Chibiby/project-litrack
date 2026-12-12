-- LLC Report by percent, plus the closing feedback (owner 2026-12-12).
-- Additive only: "tested" becomes optional (percent reports have none) and
-- one new table. No existing row is read or changed.

-- AlterTable
ALTER TABLE "LlcReport" ALTER COLUMN "tested" DROP NOT NULL;

-- CreateTable
CREATE TABLE "LlcFeedback" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "schoolYearId" TEXT NOT NULL,
    "termSubjectId" TEXT NOT NULL,
    "term" "TermPeriod" NOT NULL,
    "hardest" TEXT NOT NULL,
    "practices" TEXT NOT NULL,
    "submittedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LlcFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LlcFeedback_schoolId_schoolYearId_idx" ON "LlcFeedback"("schoolId", "schoolYearId");

-- CreateIndex
CREATE INDEX "LlcFeedback_termSubjectId_idx" ON "LlcFeedback"("termSubjectId");

-- CreateIndex
CREATE INDEX "LlcFeedback_submittedById_idx" ON "LlcFeedback"("submittedById");

-- CreateIndex
CREATE UNIQUE INDEX "LlcFeedback_schoolYearId_termSubjectId_term_key" ON "LlcFeedback"("schoolYearId", "termSubjectId", "term");

-- AddForeignKey
ALTER TABLE "LlcFeedback" ADD CONSTRAINT "LlcFeedback_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LlcFeedback" ADD CONSTRAINT "LlcFeedback_schoolYearId_fkey" FOREIGN KEY ("schoolYearId") REFERENCES "SchoolYear"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LlcFeedback" ADD CONSTRAINT "LlcFeedback_termSubjectId_fkey" FOREIGN KEY ("termSubjectId") REFERENCES "TermSubject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LlcFeedback" ADD CONSTRAINT "LlcFeedback_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
