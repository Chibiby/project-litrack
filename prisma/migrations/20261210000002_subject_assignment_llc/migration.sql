-- Subject Assignment and the Least Learned Competencies report. Additive only:
-- two new tables. No existing row is read or changed.

-- CreateTable
CREATE TABLE "SubjectAssignment" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "termSubjectId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubjectAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LlcReport" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "schoolYearId" TEXT NOT NULL,
    "termSubjectId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "term" "TermPeriod" NOT NULL,
    "tested" INTEGER NOT NULL,
    "items" JSONB NOT NULL,
    "submittedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LlcReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubjectAssignment_termSubjectId_key" ON "SubjectAssignment"("termSubjectId");

-- CreateIndex
CREATE INDEX "SubjectAssignment_schoolId_idx" ON "SubjectAssignment"("schoolId");

-- CreateIndex
CREATE INDEX "SubjectAssignment_teacherId_idx" ON "SubjectAssignment"("teacherId");

-- CreateIndex
CREATE INDEX "LlcReport_schoolId_schoolYearId_idx" ON "LlcReport"("schoolId", "schoolYearId");

-- CreateIndex
CREATE INDEX "LlcReport_termSubjectId_idx" ON "LlcReport"("termSubjectId");

-- CreateIndex
CREATE INDEX "LlcReport_sectionId_idx" ON "LlcReport"("sectionId");

-- CreateIndex
CREATE INDEX "LlcReport_submittedById_idx" ON "LlcReport"("submittedById");

-- CreateIndex
CREATE UNIQUE INDEX "LlcReport_schoolYearId_termSubjectId_sectionId_term_key" ON "LlcReport"("schoolYearId", "termSubjectId", "sectionId", "term");

-- AddForeignKey
ALTER TABLE "SubjectAssignment" ADD CONSTRAINT "SubjectAssignment_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubjectAssignment" ADD CONSTRAINT "SubjectAssignment_termSubjectId_fkey" FOREIGN KEY ("termSubjectId") REFERENCES "TermSubject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubjectAssignment" ADD CONSTRAINT "SubjectAssignment_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LlcReport" ADD CONSTRAINT "LlcReport_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LlcReport" ADD CONSTRAINT "LlcReport_schoolYearId_fkey" FOREIGN KEY ("schoolYearId") REFERENCES "SchoolYear"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LlcReport" ADD CONSTRAINT "LlcReport_termSubjectId_fkey" FOREIGN KEY ("termSubjectId") REFERENCES "TermSubject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LlcReport" ADD CONSTRAINT "LlcReport_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LlcReport" ADD CONSTRAINT "LlcReport_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Defense in depth for direct PostgREST access, like every other table;
-- app reads and writes go through Prisma.
ALTER TABLE "SubjectAssignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LlcReport" ENABLE ROW LEVEL SECURITY;
