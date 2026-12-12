-- Add Filipino to Grade 1 (project owner, 2026-12-12), right after Language,
-- in the Super Admin template ("TermSubjectDefault") and on every school's own
-- Grade 1 sheet ("TermSubject"). Grade 1 Filipino can then be assigned on the
-- School Head's Subject Assignment tab and gets an LLC Report.
--
-- DATA ONLY. No DDL. Adds one row per live Grade 1 that has no active
-- Filipino subject yet, then moves "position" so Filipino sits directly after
-- Language. No subject is renamed, archived or removed, no score touched.
-- A Grade 1 with no Language keeps Filipino last.
--
-- Bounded: active rows of live G1 grades. Idempotent: a second run inserts
-- nothing and updates nothing.

-- 1. Template.
INSERT INTO "TermSubjectDefault" ("id", "gradeLevelType", "name", "position", "updatedAt")
SELECT gen_random_uuid()::text, 'G1', 'Filipino', 999, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "TermSubjectDefault"
    WHERE "gradeLevelType" = 'G1' AND "deletedAt" IS NULL AND lower(btrim("name")) = 'filipino'
);

-- 2. Every school's live Grade 1.
INSERT INTO "TermSubject" ("id", "schoolId", "gradeLevelId", "name", "position", "updatedAt")
SELECT gen_random_uuid()::text, g."schoolId", g."id", 'Filipino', 999, CURRENT_TIMESTAMP
FROM "GradeLevel" g
WHERE g."type" = 'G1'
  AND g."deletedAt" IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM "TermSubject" s
      WHERE s."gradeLevelId" = g."id" AND s."deletedAt" IS NULL AND lower(btrim(s."name")) = 'filipino'
  );

-- 3. Filipino directly after Language: it borrows Language's place and sorts
--    just behind it; every other subject keeps its order.
WITH keyed AS (
    SELECT d."id", d."gradeLevelType" AS grp,
           CASE WHEN lower(btrim(d."name")) = 'filipino'
                THEN COALESCE((SELECT l."position" FROM "TermSubjectDefault" l
                               WHERE l."gradeLevelType" = d."gradeLevelType" AND l."deletedAt" IS NULL
                                 AND lower(btrim(l."name")) = 'language' LIMIT 1), d."position")
                ELSE d."position" END AS k1,
           CASE WHEN lower(btrim(d."name")) = 'filipino' THEN 2
                WHEN lower(btrim(d."name")) = 'language' THEN 1 ELSE 0 END AS k2,
           d."name", d."position"
    FROM "TermSubjectDefault" d
    WHERE d."deletedAt" IS NULL AND d."gradeLevelType" = 'G1'
), ordered AS (
    SELECT "id", row_number() OVER (PARTITION BY grp ORDER BY k1, k2, "name", "id") - 1 AS pos, "position"
    FROM keyed
)
UPDATE "TermSubjectDefault" d
SET "position" = o.pos, "updatedAt" = CURRENT_TIMESTAMP
FROM ordered o
WHERE d."id" = o."id" AND o."position" <> o.pos;

WITH g1 AS (
    SELECT s.*
    FROM "TermSubject" s
    JOIN "GradeLevel" g ON g."id" = s."gradeLevelId"
    WHERE s."deletedAt" IS NULL AND g."deletedAt" IS NULL AND g."type" = 'G1'
), keyed AS (
    SELECT s."id", s."gradeLevelId" AS grp,
           CASE WHEN lower(btrim(s."name")) = 'filipino'
                THEN COALESCE((SELECT min(l."position") FROM g1 l
                               WHERE l."gradeLevelId" = s."gradeLevelId"
                                 AND lower(btrim(l."name")) = 'language'), s."position")
                ELSE s."position" END AS k1,
           CASE WHEN lower(btrim(s."name")) = 'filipino' THEN 2
                WHEN lower(btrim(s."name")) = 'language' THEN 1 ELSE 0 END AS k2,
           s."name", s."position"
    FROM g1 s
), ordered AS (
    SELECT "id", row_number() OVER (PARTITION BY grp ORDER BY k1, k2, "name", "id") - 1 AS pos, "position"
    FROM keyed
)
UPDATE "TermSubject" s
SET "position" = o.pos, "updatedAt" = CURRENT_TIMESTAMP
FROM ordered o
WHERE s."id" = o."id" AND o."position" <> o.pos;
