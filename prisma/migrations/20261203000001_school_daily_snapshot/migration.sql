-- Per-school daily School Head dashboard figures, for its "since last week"
-- growth chips. Additive only: one new table. No existing row is read or changed.

-- CreateTable
CREATE TABLE "SchoolDailySnapshot" (
    "schoolId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "enrolledLearners" INTEGER NOT NULL,
    "aralLearners" INTEGER NOT NULL,
    "aralTutors" INTEGER NOT NULL,
    "assignedAralLearners" INTEGER NOT NULL,
    "compliantTeachers" INTEGER NOT NULL,
    "activeTeachers" INTEGER NOT NULL,
    "tutorsBehind" INTEGER NOT NULL,
    "discrepancies" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolDailySnapshot_pkey" PRIMARY KEY ("schoolId","dateKey")
);

-- AddForeignKey
ALTER TABLE "SchoolDailySnapshot" ADD CONSTRAINT "SchoolDailySnapshot_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Defense in depth for direct PostgREST access, like every other table;
-- app reads and writes go through Prisma.
ALTER TABLE "SchoolDailySnapshot" ENABLE ROW LEVEL SECURITY;
