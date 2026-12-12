-- One LLC entry per subject per term: the percents move onto the feedback row.
-- Additive: a nullable column, no row read or changed.
ALTER TABLE "LlcFeedback" ADD COLUMN "items" JSONB;
