-- Put Grades 2-6 End of Terms subjects in the project owner's order
-- (2026-12-10), in the Super Admin templates ("TermSubjectDefault") and on
-- every school's own sheet ("TermSubject").
--
--   G2      Filipino, English, Math, GMRC, Makabansa
--   G3      Filipino, English, Math, Science, GMRC, Makabansa
--   G4-G6   Filipino, English, Math, Science, Araling Panlipunan,
--           GMRC / Values Education, TLE / EPP, MAPEH
--
-- DATA ONLY, "position" only. No DDL, no rename, no subject added, archived
-- or removed, no score touched. Kindergarten, Grade 1 (order still tentative)
-- and Grades 7-12 are left alone. A subject the list does not name (ALIVE,
-- for example) keeps its place relative to other such subjects, after the
-- listed ones. School Heads can still reorder their own sheet afterwards.
--
-- Bounded: active rows of live G2-G6 grades whose position really changes.
-- Idempotent: a second run updates nothing.

WITH target(grades, name, rank) AS (
    VALUES
        ('G2,G3,G4,G5,G6', 'filipino', 1),
        ('G2,G3,G4,G5,G6', 'english', 2),
        ('G2,G3,G4,G5,G6', 'math', 3),
        ('G2,G3,G4,G5,G6', 'mathematics', 3),
        ('G3,G4,G5,G6', 'science', 4),
        ('G4,G5,G6', 'araling panlipunan', 5),
        ('G4,G5,G6', 'araling panlipunan (ap)', 5),
        ('G4,G5,G6', 'araling panlipunan/makabansa', 5),
        ('G2,G3,G4,G5,G6', 'gmrc', 6),
        ('G4,G5,G6', 'gmrc/values education', 6),
        ('G4,G5,G6', 'values education', 6),
        ('G4,G5,G6', 'edukasyon sa pagpapakatao', 6),
        ('G2,G3', 'makabansa', 7),
        ('G4,G5,G6', 'tle', 8),
        ('G4,G5,G6', 'epp', 8),
        ('G4,G5,G6', 'tle/epp', 8),
        ('G4,G5,G6', 'mapeh', 9)
),
ordered AS (
    SELECT d."id",
           row_number() OVER (
               PARTITION BY d."gradeLevelType"
               ORDER BY COALESCE(t.rank, 99), d."position", d."name", d."id"
           ) - 1 AS pos
    FROM "TermSubjectDefault" d
    LEFT JOIN target t
      ON t.name = lower(btrim(d."name"))
     AND d."gradeLevelType"::text = ANY (string_to_array(t.grades, ','))
    WHERE d."deletedAt" IS NULL
      AND d."gradeLevelType" IN ('G2', 'G3', 'G4', 'G5', 'G6')
)
UPDATE "TermSubjectDefault" d
SET "position" = o.pos, "updatedAt" = CURRENT_TIMESTAMP
FROM ordered o
WHERE d."id" = o."id" AND d."position" <> o.pos;

WITH target(grades, name, rank) AS (
    VALUES
        ('G2,G3,G4,G5,G6', 'filipino', 1),
        ('G2,G3,G4,G5,G6', 'english', 2),
        ('G2,G3,G4,G5,G6', 'math', 3),
        ('G2,G3,G4,G5,G6', 'mathematics', 3),
        ('G3,G4,G5,G6', 'science', 4),
        ('G4,G5,G6', 'araling panlipunan', 5),
        ('G4,G5,G6', 'araling panlipunan (ap)', 5),
        ('G4,G5,G6', 'araling panlipunan/makabansa', 5),
        ('G2,G3,G4,G5,G6', 'gmrc', 6),
        ('G4,G5,G6', 'gmrc/values education', 6),
        ('G4,G5,G6', 'values education', 6),
        ('G4,G5,G6', 'edukasyon sa pagpapakatao', 6),
        ('G2,G3', 'makabansa', 7),
        ('G4,G5,G6', 'tle', 8),
        ('G4,G5,G6', 'epp', 8),
        ('G4,G5,G6', 'tle/epp', 8),
        ('G4,G5,G6', 'mapeh', 9)
),
ordered AS (
    SELECT s."id",
           row_number() OVER (
               PARTITION BY s."gradeLevelId"
               ORDER BY COALESCE(t.rank, 99), s."position", s."name", s."id"
           ) - 1 AS pos
    FROM "TermSubject" s
    JOIN "GradeLevel" g ON g."id" = s."gradeLevelId"
    LEFT JOIN target t
      ON t.name = lower(btrim(s."name"))
     AND g."type"::text = ANY (string_to_array(t.grades, ','))
    WHERE s."deletedAt" IS NULL
      AND g."deletedAt" IS NULL
      AND g."type" IN ('G2', 'G3', 'G4', 'G5', 'G6')
)
UPDATE "TermSubject" s
SET "position" = o.pos, "updatedAt" = CURRENT_TIMESTAMP
FROM ordered o
WHERE s."id" = o."id" AND s."position" <> o.pos;
