-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "cnae" VARCHAR(7),
ADD COLUMN     "contribuinte_ipi" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "regime_pis_cofins" VARCHAR(50);

-- AlterTable
ALTER TABLE "documents" ADD COLUMN     "supplier_id" UUID,
ADD COLUMN     "systax_cache_hit" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "systax_log_id" UUID,
ADD COLUMN     "systax_queried_at" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "systax_query_logs" (
    "id" UUID NOT NULL,
    "document_id" UUID,
    "endpoint" VARCHAR(255) NOT NULL,
    "payload" JSONB NOT NULL,
    "response_status" SMALLINT NOT NULL,
    "response_data" JSONB NOT NULL,
    "error_message" TEXT,
    "response_time_ms" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "systax_query_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "systax_regime_ids" (
    "id" UUID NOT NULL,
    "regime_type" VARCHAR(50) NOT NULL,
    "systax_id" INTEGER NOT NULL,
    "description" VARCHAR(255),
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "systax_regime_ids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" UUID NOT NULL,
    "cnpj" VARCHAR(14) NOT NULL,
    "razao_social" VARCHAR(255) NOT NULL,
    "uf" VARCHAR(2) NOT NULL,
    "cnae" VARCHAR(7),
    "contribuinte_ipi" BOOLEAN NOT NULL DEFAULT false,
    "regime_pis_cofins" VARCHAR(50),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "systax_query_logs_document_id_idx" ON "systax_query_logs"("document_id");

-- CreateIndex
CREATE INDEX "systax_query_logs_created_at_idx" ON "systax_query_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "systax_regime_ids_regime_type_key" ON "systax_regime_ids"("regime_type");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_cnpj_key" ON "suppliers"("cnpj");

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "systax_query_logs" ADD CONSTRAINT "systax_query_logs_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

