-- Optional initialization hook for PostgreSQL container startup.
-- Prisma migrations or schema push will also manage tables/indexes cleanly.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
