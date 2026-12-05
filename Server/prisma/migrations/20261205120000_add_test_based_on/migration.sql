-- A lab's customized copy of a global test points back at the original.
ALTER TABLE "public"."test_definitions" ADD COLUMN IF NOT EXISTS "basedOnId" UUID;

CREATE INDEX IF NOT EXISTS "test_definitions_basedOnId_idx"
  ON "public"."test_definitions"("basedOnId");

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'test_definitions_basedOnId_fkey'
  ) THEN
    ALTER TABLE "public"."test_definitions"
      ADD CONSTRAINT "test_definitions_basedOnId_fkey"
      FOREIGN KEY ("basedOnId") REFERENCES "public"."test_definitions"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;