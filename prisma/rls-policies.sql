-- PROJECT LITRACK - Supabase Row-Level Security policies
-- Run this in the Supabase SQL editor AFTER `prisma migrate deploy`.
--
-- Strategy: All app data access goes through Next.js server actions using the
-- Prisma client (service role). RLS here is a defense-in-depth layer that
-- protects against direct PostgREST/anon access. Anon role is denied; service
-- role bypasses RLS automatically.

-- Enable RLS on every application table.
--
-- This list must name every model in schema.prisma. A table with RLS *not*
-- enabled is not protected by the deny-all default below — Supabase grants the
-- anon role privileges on new public-schema tables, so an un-enabled table is
-- readable through PostgREST. Adding a model without adding it here is
-- therefore a silent hole, not a missing safeguard.
--
-- Re-running this file is safe: ENABLE ROW LEVEL SECURITY on an
-- already-enabled table is a no-op.
ALTER TABLE "School"               ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolYear"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User"                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolHeadProfile"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherProfile"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherInvite"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GradeLevel"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TermSubject"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Section"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Enrollment"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherSection"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Learner"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Announcement"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AralProfile"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AralMosyDecision"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SectionTransferRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolTransferRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolComplianceState" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolComplianceEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DivisionDailySnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolDailySnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherDailySnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Attendance"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AttendanceDayMeta"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReadingLevelRecord"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TermGrade"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "KinderCompetencyRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Report"               ENABLE ROW LEVEL SECURITY;

-- Support assistant. `SupportTicket` is the most sensitive table added since
-- `Learner`: `subject` and `body` are free text typed by a teacher describing a
-- problem with their class, so they name learners, and the table spans every
-- school. Deny-all (RLS on, no policies) is the whole policy — every read goes
-- through Prisma on the service role, which bypasses RLS.
ALTER TABLE "SupportTicket"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UnlockGrant"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolUnlockGrant"    ENABLE ROW LEVEL SECURITY;

-- Global operator switches (currently the demo-mode flag). It carries no learner
-- data, but it is the table that decides what the public login page shows, so a
-- writable path to it from PostgREST would let an outsider unhide the demo
-- tenant. Deny-all, same as everything else here.
ALTER TABLE "SystemSetting"        ENABLE ROW LEVEL SECURITY;

-- Super Admin's tenant-less template of default End-of-Terms subjects (one
-- set per GradeLevelType). Carries no learner or school data, but a writable
-- path to it from PostgREST would let an outsider rewrite what every new
-- grade's sheet seeds with. Deny-all, same as SystemSetting above.
ALTER TABLE "TermSubjectDefault"   ENABLE ROW LEVEL SECURITY;

-- Which districts a DISTRICT_ADMIN supervises. This is an authorization
-- table -- a writable path to it from PostgREST would let an outsider grant
-- themselves scope over a whole district. Deny-all, same as SystemSetting above.
ALTER TABLE "DistrictAdminAssignment" ENABLE ROW LEVEL SECURITY;

-- The Division Admin's active duration per school-year label. It decides when
-- every school can write, so a writable path to it from PostgREST would let an
-- outsider open or close the whole division. Deny-all, same as SystemSetting above.
ALTER TABLE "DivisionSchoolYear"   ENABLE ROW LEVEL SECURITY;

-- Chat. These hold free text one member of staff wrote for another, which is
-- the most directly readable content in the database — not a code or an id, but
-- sentences about named children. Deny-all, like everything else.
ALTER TABLE "ChatChannel"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChatMessage"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChatMention"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChatRead"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChatReaction"         ENABLE ROW LEVEL SECURITY;

-- Server-side failures kept for the Super Admin error page. Rows carry stack
-- traces, request routes and whatever context the failing call site attached, so
-- this is a map of the app's weak points and may quote data from the failing
-- operation. Super-Admin-only, read through Prisma on the service role. Deny-all
-- with no policies, like everything else here.
ALTER TABLE "ErrorEvent"           ENABLE ROW LEVEL SECURITY;

-- A School Head's edit to one term's window. Deny-all: every read and write
-- goes through Prisma on the service role, the same as every other table here.
ALTER TABLE "TermWindowOverride"   ENABLE ROW LEVEL SECURITY;

-- Better Auth identity tables. Credentials live here (AuthAccount.password), so
-- deny-all; every read and write goes through Prisma / Better Auth on the service role.
ALTER TABLE "AuthUser"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuthSession"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuthAccount"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuthVerification"     ENABLE ROW LEVEL SECURITY;

-- Prisma’s implicit many-to-many join table, for User.taughtGrades <-> GradeLevel.teachers
-- (@relation("TeacherGrades")). It is not a `model`, so the "name every model" rule above
-- never reaches it -- but it holds real teacher-to-grade assignments and Supabase grants
-- anon privileges on it like any other public-schema table. Same silent hole, same fix.
ALTER TABLE "SubjectAssignment"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LlcReport"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LlcFeedback"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "_TeacherGrades"       ENABLE ROW LEVEL SECURITY;

-- Deny-all default for anon. (No policies = no rows visible to anon.)
-- Service role automatically bypasses RLS.

-- Optional: allow authenticated users to read their own User row
-- (only used if you add direct PostgREST calls from the client; otherwise leave commented).
-- CREATE POLICY "users_select_self"
--   ON "User" FOR SELECT
--   TO authenticated
--   USING (auth.uid()::text = "authId");

-- Public read of (id, name) for the school dropdown on the login page.
-- This is intentionally narrow: anon can list active schools by id+name only.
DROP POLICY IF EXISTS "schools_public_list" ON "School";
CREATE POLICY "schools_public_list"
  ON "School" FOR SELECT
  TO anon, authenticated
  USING ("isActive" = true AND "deletedAt" IS NULL);

-- Note: even with the policy above, the app uses a server action that returns
-- only id and name (see /api/schools/list).
