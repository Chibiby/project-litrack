-- Daily division headline figures for the Super Admin dashboard's growth chips.
-- Additive only: one new table. No existing row is read or changed.

-- CreateTable
CREATE TABLE "DivisionDailySnapshot" (
    "dateKey" TEXT NOT NULL,
    "schoolYearLabel" TEXT,
    "enrolledLearners" INTEGER NOT NULL,
    "aralLearners" INTEGER NOT NULL,
    "aralTutors" INTEGER NOT NULL,
    "completeDataSchools" INTEGER NOT NULL,
    "noDataSchools" INTEGER NOT NULL,
    "notUpdatedSchools" INTEGER NOT NULL,
    "discrepancySchools" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DivisionDailySnapshot_pkey" PRIMARY KEY ("dateKey")
);

-- CreateIndex
CREATE INDEX "DivisionDailySnapshot_schoolYearLabel_dateKey_idx" ON "DivisionDailySnapshot"("schoolYearLabel", "dateKey");
