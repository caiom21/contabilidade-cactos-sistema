-- 1. Add search_vector column if explicitly not handled by prisma (though schema has Unsupported("tsvector"))
-- In PostgreSQL, we create the column and the trigger for automatic updates.

ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "search_vector" tsvector;

-- 2. Create the function to update search_vector
CREATE OR REPLACE FUNCTION documents_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('portuguese', coalesce(NEW.file_name, '')), 'A') ||
    setweight(to_tsvector('portuguese', coalesce(array_to_string(NEW.tags, ' '), '')), 'B');
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

-- 3. Create the trigger
DROP TRIGGER IF EXISTS trg_documents_search_vector_update ON "documents";
CREATE TRIGGER trg_documents_search_vector_update
BEFORE INSERT OR UPDATE ON "documents"
FOR EACH ROW EXECUTE FUNCTION documents_search_vector_update();

-- 4. Create the GIN index for Full-Text Search
CREATE INDEX IF NOT EXISTS "documents_search_vector_idx" ON "documents" USING GIN ("search_vector");

-- 5. Create index for versioning (if not handled by prisma index)
CREATE INDEX IF NOT EXISTS "documents_version_of_idx" ON "documents" ("version_of");

-- 6. Initial update for existing records
UPDATE "documents" SET "search_vector" = 
  setweight(to_tsvector('portuguese', coalesce(file_name, '')), 'A') ||
  setweight(to_tsvector('portuguese', coalesce(array_to_string(tags, ' '), '')), 'B');
