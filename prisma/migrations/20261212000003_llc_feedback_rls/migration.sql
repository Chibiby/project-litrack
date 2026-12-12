-- Defense in depth for direct PostgREST access, like every other table;
-- app reads and writes go through Prisma. Additive: no row is read or changed.
ALTER TABLE "LlcFeedback" ENABLE ROW LEVEL SECURITY;
