-- Migration 036 — Rename systax_query_logs to external_query_logs_archive
-- @since v11.0 — Systax integration retired; table preserved for historical audit trail
-- The Prisma model SystaxQueryLog keeps @map("systax_query_logs") for reference.
-- No application code should write to this table after v11.0.

ALTER TABLE systax_query_logs RENAME TO external_query_logs_archive;
ALTER INDEX IF EXISTS systax_query_logs_pkey RENAME TO external_query_logs_archive_pkey;

-- Add deprecation comment
COMMENT ON TABLE external_query_logs_archive IS
  '[@DEPRECATED v11.0] Historical Systax API query log — read-only archive. '
  'New auditing uses CactosTaxEngine exclusively. Do not write.';
