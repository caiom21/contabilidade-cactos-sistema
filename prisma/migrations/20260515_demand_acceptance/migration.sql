-- CreateTable
CREATE TABLE "demand_assignees" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "demand_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "accepted_at" TIMESTAMPTZ(6),
    "accepted_by_id" UUID,
    "scheduled_conclusion" TIMESTAMPTZ(6),
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by_id" UUID,

    CONSTRAINT "demand_assignees_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "demands" ADD COLUMN "first_accepted_at" TIMESTAMPTZ(6);
ALTER TABLE "demands" ADD COLUMN "first_accepted_by_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "demand_assignees_demand_id_user_id_key" ON "demand_assignees"("demand_id", "user_id");

-- AddForeignKey
ALTER TABLE "demand_assignees" ADD CONSTRAINT "demand_assignees_demand_id_fkey" FOREIGN KEY ("demand_id") REFERENCES "demands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demand_assignees" ADD CONSTRAINT "demand_assignees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- DATA MIGRATION: Migrate from implicit many-to-many to explicit pivot table
DO $$ 
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = '_DemandResponsibles') THEN
        INSERT INTO "demand_assignees" ("demand_id", "user_id", "assigned_at")
        SELECT "A", "B", NOW() FROM "_DemandResponsibles";
        
        -- DROP implicit table
        DROP TABLE "_DemandResponsibles";
    END IF;
END $$;
