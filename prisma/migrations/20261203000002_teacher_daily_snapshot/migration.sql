-- Per-teacher daily teacher dashboard figures, for its "since last week"
-- growth chips. Additive only: one new table. No existing row is read or changed.

-- CreateTable
CREATE TABLE "TeacherDailySnapshot" (
    "teacherId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "learners" INTEGER NOT NULL,
    "aralLearners" INTEGER NOT NULL,
    "pendingProfiles" INTEGER NOT NULL,
    "readingDue" INTEGER NOT NULL,
    "attendanceMarked" INTEGER NOT NULL,
    "readingRecorded" INTEGER NOT NULL,
    "profilesDone" INTEGER NOT NULL,
    "tasksDone" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeacherDailySnapshot_pkey" PRIMARY KEY ("teacherId","dateKey")
);

-- CreateIndex
CREATE INDEX "TeacherDailySnapshot_schoolId_idx" ON "TeacherDailySnapshot"("schoolId");

-- AddForeignKey
ALTER TABLE "TeacherDailySnapshot" ADD CONSTRAINT "TeacherDailySnapshot_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherDailySnapshot" ADD CONSTRAINT "TeacherDailySnapshot_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Defense in depth for direct PostgREST access, like every other table;
-- app reads and writes go through Prisma.
ALTER TABLE "TeacherDailySnapshot" ENABLE ROW LEVEL SECURITY;
