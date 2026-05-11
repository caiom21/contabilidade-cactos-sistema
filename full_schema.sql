-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'ACCOUNTANT', 'AUXILIARY');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('FGTS', 'NF', 'ICMS', 'CERT', 'OUTROS');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('PENDENTE', 'PROCESSANDO', 'CONCLUIDO', 'VENCIDO', 'SCANNING', 'VIRUS_DETECTED', 'METADATA_MISMATCH');

-- CreateEnum
CREATE TYPE "PortfolioPermissionLevel" AS ENUM ('VIEW', 'EDIT', 'MANAGE');

-- CreateEnum
CREATE TYPE "PermissionResourceType" AS ENUM ('PORTFOLIO', 'CATEGORY', 'CLIENT');

-- CreateEnum
CREATE TYPE "CalculationStatus" AS ENUM ('DRAFT', 'APPROVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FiscalType" AS ENUM ('NFE', 'NFSE');

-- CreateTable
CREATE TABLE "users" (
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'AUXILIARY',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "mfa_secret" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "last_login_at" TIMESTAMP(3),
    "id" UUID NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "action" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "resource_id" UUID,
    "details" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "hash" TEXT NOT NULL,
    "previous_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "cnpj" TEXT NOT NULL,
    "nome_razao_social" TEXT NOT NULL,
    "nome_fantasia" TEXT,
    "email" TEXT,
    "telefone" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "id" UUID NOT NULL,
    "responsible_user_id" UUID NOT NULL,
    "extra_metadata" JSONB DEFAULT '{}',
    "cnae" VARCHAR(7),
    "contribuinte_ipi" BOOLEAN NOT NULL DEFAULT false,
    "regime_pis_cofins" VARCHAR(50),

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "file_name" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "document_type" "DocumentType" NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'PENDENTE',
    "due_date" TIMESTAMP(3),
    "competencia" TIMESTAMP(3),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "version_of" UUID,
    "version_number" SMALLINT NOT NULL DEFAULT 1,
    "search_vector" tsvector,
    "category_id" UUID,
    "extra_metadata" JSONB DEFAULT '{}',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "fiscal_type" "FiscalType" NOT NULL DEFAULT 'NFE',
    "access_key" TEXT,
    "nfe_access_key" VARCHAR(44),
    "dps_id" VARCHAR(50),
    "parse_status" VARCHAR(30),
    "audit_status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "calculated_icms_centavos" BIGINT,
    "divergence_value_centavos" BIGINT,
    "selected_uf" VARCHAR(2),
    "supplier_id" UUID,
    "systax_cache_hit" BOOLEAN NOT NULL DEFAULT false,
    "systax_log_id" UUID,
    "systax_queried_at" TIMESTAMPTZ(6),
    "audited_at" TIMESTAMPTZ(6),
    "is_reviewed" BOOLEAN NOT NULL DEFAULT false,
    "reviewed_at" TIMESTAMPTZ(6),
    "reviewed_by_user_id" UUID,
    "source_type" VARCHAR(30) NOT NULL DEFAULT 'MANUAL_UPLOAD',
    "raw_xml" TEXT,
    "recovery_opportunity" BOOLEAN NOT NULL DEFAULT false,
    "decreto_aplicado" VARCHAR(100),
    "total_value_centavos" BIGINT,
    "bc_icms_centavos" BIGINT,
    "v_icms_centavos" BIGINT,
    "v_icms_st_centavos" BIGINT,
    "v_ipi_centavos" BIGINT,
    "v_outro_centavos" BIGINT,
    "iss_aliquota_bps" BIGINT,
    "v_iss_centavos" BIGINT,
    "v_iss_retido_centavos" BIGINT,
    "v_pis_retido_centavos" BIGINT,
    "v_cofins_retido_centavos" BIGINT,
    "v_csll_retido_centavos" BIGINT,
    "v_ir_retido_centavos" BIGINT,
    "v_inss_retido_centavos" BIGINT,
    "tp_nf" INTEGER,
    "servico_codigo" VARCHAR(20),
    "municipio_nome" VARCHAR(100),
    "municipio_ibge" VARCHAR(7),

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_portfolios" (
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,

    CONSTRAINT "client_portfolios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portfolio_members" (
    "permission_level" "PortfolioPermissionLevel" NOT NULL DEFAULT 'VIEW',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id" UUID NOT NULL,
    "portfolio_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "granted_by" UUID,

    CONSTRAINT "portfolio_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_portfolio_assignments" (
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "portfolio_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "assigned_by" UUID,

    CONSTRAINT "client_portfolio_assignments_pkey" PRIMARY KEY ("portfolio_id","client_id")
);

-- CreateTable
CREATE TABLE "document_categories" (
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "parent_id" UUID,
    "level" SMALLINT NOT NULL,
    "required_metadata" JSONB DEFAULT '{}',
    "retention_years" INTEGER NOT NULL DEFAULT 5,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id" UUID NOT NULL,

    CONSTRAINT "document_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_permissions" (
    "resource_type" "PermissionResourceType" NOT NULL,
    "resource_id" UUID NOT NULL,
    "actions" TEXT[] DEFAULT ARRAY['VIEW']::TEXT[],
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "granted_by" UUID,

    CONSTRAINT "user_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_rule_versions" (
    "rule_code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "formula" JSONB NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_until" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id" UUID NOT NULL,
    "created_by" UUID,

    CONSTRAINT "tax_rule_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calculation_sheets" (
    "competencia" DATE NOT NULL,
    "base_value" BIGINT NOT NULL,
    "calculated_tax" BIGINT NOT NULL,
    "applied_formula" JSONB NOT NULL,
    "status" "CalculationStatus" NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "tax_rule_version_id" UUID NOT NULL,
    "approved_by" UUID,
    "created_by" UUID NOT NULL,

    CONSTRAINT "calculation_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "xml_parse_jobs" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "attempt" SMALLINT NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "scheduled_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "xml_parse_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_jobs" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "attempt" SMALLINT NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "scheduled_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_jobs_pkey" PRIMARY KEY ("id")
);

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
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "systax_query_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "systax_regime_ids" (
    "id" UUID NOT NULL,
    "regime_type" VARCHAR(50) NOT NULL,
    "systax_id" INTEGER NOT NULL,
    "description" VARCHAR(255),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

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
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "digital_certificates" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "encrypted_file" TEXT NOT NULL,
    "encrypted_password" TEXT NOT NULL,
    "expiry_date" TIMESTAMPTZ(6) NOT NULL,
    "notified_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "digital_certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_events" (
    "id" UUID NOT NULL,
    "certificate_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "performed_by" VARCHAR(100) NOT NULL,
    "success" BOOLEAN NOT NULL,
    "details" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificate_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "capture_jobs" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "certificate_id" UUID NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "attempt" SMALLINT NOT NULL DEFAULT 0,
    "downloaded" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "errors_count" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "scheduled_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "capture_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_rules" (
    "id" UUID NOT NULL,
    "ncm" VARCHAR(8) NOT NULL,
    "ncmPrefix" VARCHAR(4) NOT NULL,
    "cest" VARCHAR(7),
    "description" TEXT,
    "state" VARCHAR(2) NOT NULL DEFAULT 'PE',
    "aliquotaInterna" INTEGER NOT NULL,
    "aliquota_fcp" INTEGER NOT NULL DEFAULT 0,
    "mva_original" INTEGER,
    "is_subst_trib" BOOLEAN NOT NULL DEFAULT false,
    "reducao_base" INTEGER NOT NULL DEFAULT 0,
    "beneficio_tipo" VARCHAR(30),
    "decreto_numero" VARCHAR(50),
    "decreto_url" TEXT,
    "valid_from" TIMESTAMPTZ(6) NOT NULL,
    "valid_until" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by_user_id" UUID NOT NULL,

    CONSTRAINT "tax_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_benefits" (
    "id" UUID NOT NULL,
    "tipo" VARCHAR(30) NOT NULL,
    "nome" VARCHAR(100) NOT NULL,
    "descricao" TEXT,
    "percentual" INTEGER NOT NULL,
    "decreto_numero" VARCHAR(50),
    "valid_from" TIMESTAMPTZ(6) NOT NULL,
    "valid_until" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tax_benefits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_tax_benefits" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "benefit_id" UUID NOT NULL,
    "activated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6),
    "notes" TEXT,

    CONSTRAINT "client_tax_benefits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_configurations" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "auto_capture_sefaz" BOOLEAN NOT NULL DEFAULT false,
    "capture_interval_hours" INTEGER NOT NULL DEFAULT 4,
    "last_capture_at" TIMESTAMPTZ(6),
    "nsu_last" VARCHAR(20),
    "regime_tributario" VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
    "hipotese_simples" SMALLINT,
    "uf_principal" VARCHAR(2) NOT NULL DEFAULT 'PE',
    "onboarding_step" SMALLINT NOT NULL DEFAULT 1,
    "onboarding_completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "client_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "audit_logs_hash_key" ON "audit_logs"("hash");

-- CreateIndex
CREATE INDEX "audit_logs_resource_resource_id_idx" ON "audit_logs"("resource", "resource_id");

-- CreateIndex
CREATE UNIQUE INDEX "clients_cnpj_key" ON "clients"("cnpj");

-- CreateIndex
CREATE UNIQUE INDEX "documents_access_key_key" ON "documents"("access_key");

-- CreateIndex
CREATE UNIQUE INDEX "documents_nfe_access_key_key" ON "documents"("nfe_access_key");

-- CreateIndex
CREATE INDEX "documents_version_of_idx" ON "documents"("version_of");

-- CreateIndex
CREATE INDEX "documents_category_id_idx" ON "documents"("category_id");

-- CreateIndex
CREATE INDEX "documents_archived_idx" ON "documents"("archived");

-- CreateIndex
CREATE INDEX "documents_total_value_centavos_idx" ON "documents"("total_value_centavos");

-- CreateIndex
CREATE UNIQUE INDEX "portfolio_members_portfolio_id_user_id_key" ON "portfolio_members"("portfolio_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_categories_code_key" ON "document_categories"("code");

-- CreateIndex
CREATE UNIQUE INDEX "user_permissions_user_id_resource_type_resource_id_key" ON "user_permissions"("user_id", "resource_type", "resource_id");

-- CreateIndex
CREATE INDEX "tax_rule_versions_rule_code_idx" ON "tax_rule_versions"("rule_code");

-- CreateIndex
CREATE INDEX "tax_rule_versions_valid_from_valid_until_idx" ON "tax_rule_versions"("valid_from", "valid_until");

-- CreateIndex
CREATE INDEX "calculation_sheets_client_id_competencia_idx" ON "calculation_sheets"("client_id", "competencia");

-- CreateIndex
CREATE INDEX "calculation_sheets_status_idx" ON "calculation_sheets"("status");

-- CreateIndex
CREATE INDEX "idx_parse_jobs_pending" ON "xml_parse_jobs"("status", "scheduled_at");

-- CreateIndex
CREATE INDEX "idx_audit_jobs_pending" ON "audit_jobs"("status", "scheduled_at");

-- CreateIndex
CREATE INDEX "systax_query_logs_document_id_idx" ON "systax_query_logs"("document_id");

-- CreateIndex
CREATE INDEX "systax_query_logs_created_at_idx" ON "systax_query_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "systax_regime_ids_regime_type_key" ON "systax_regime_ids"("regime_type");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_cnpj_key" ON "suppliers"("cnpj");

-- CreateIndex
CREATE UNIQUE INDEX "digital_certificates_client_id_key" ON "digital_certificates"("client_id");

-- CreateIndex
CREATE INDEX "idx_cert_events_client" ON "certificate_events"("client_id");

-- CreateIndex
CREATE INDEX "idx_capture_jobs_pending" ON "capture_jobs"("status", "scheduled_at");

-- CreateIndex
CREATE INDEX "idx_taxrule_ncm_state" ON "tax_rules"("ncm", "state");

-- CreateIndex
CREATE INDEX "idx_taxrule_prefix_state" ON "tax_rules"("ncmPrefix", "state");

-- CreateIndex
CREATE INDEX "idx_taxrule_st" ON "tax_rules"("is_subst_trib");

-- CreateIndex
CREATE UNIQUE INDEX "client_tax_benefits_client_id_benefit_id_key" ON "client_tax_benefits"("client_id", "benefit_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_configurations_client_id_key" ON "client_configurations"("client_id");

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_responsible_user_id_fkey" FOREIGN KEY ("responsible_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "document_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_version_of_fkey" FOREIGN KEY ("version_of") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_portfolios" ADD CONSTRAINT "client_portfolios_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_members" ADD CONSTRAINT "portfolio_members_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_members" ADD CONSTRAINT "portfolio_members_portfolio_id_fkey" FOREIGN KEY ("portfolio_id") REFERENCES "client_portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_members" ADD CONSTRAINT "portfolio_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_portfolio_assignments" ADD CONSTRAINT "client_portfolio_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_portfolio_assignments" ADD CONSTRAINT "client_portfolio_assignments_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_portfolio_assignments" ADD CONSTRAINT "client_portfolio_assignments_portfolio_id_fkey" FOREIGN KEY ("portfolio_id") REFERENCES "client_portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_categories" ADD CONSTRAINT "document_categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "document_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_rule_versions" ADD CONSTRAINT "tax_rule_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calculation_sheets" ADD CONSTRAINT "calculation_sheets_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calculation_sheets" ADD CONSTRAINT "calculation_sheets_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calculation_sheets" ADD CONSTRAINT "calculation_sheets_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calculation_sheets" ADD CONSTRAINT "calculation_sheets_tax_rule_version_id_fkey" FOREIGN KEY ("tax_rule_version_id") REFERENCES "tax_rule_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xml_parse_jobs" ADD CONSTRAINT "xml_parse_jobs_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_jobs" ADD CONSTRAINT "audit_jobs_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "systax_query_logs" ADD CONSTRAINT "systax_query_logs_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_certificates" ADD CONSTRAINT "digital_certificates_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificate_events" ADD CONSTRAINT "certificate_events_certificate_id_fkey" FOREIGN KEY ("certificate_id") REFERENCES "digital_certificates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "capture_jobs" ADD CONSTRAINT "capture_jobs_certificate_id_fkey" FOREIGN KEY ("certificate_id") REFERENCES "digital_certificates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_rules" ADD CONSTRAINT "tax_rules_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_tax_benefits" ADD CONSTRAINT "client_tax_benefits_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_tax_benefits" ADD CONSTRAINT "client_tax_benefits_benefit_id_fkey" FOREIGN KEY ("benefit_id") REFERENCES "tax_benefits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_configurations" ADD CONSTRAINT "client_configurations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

