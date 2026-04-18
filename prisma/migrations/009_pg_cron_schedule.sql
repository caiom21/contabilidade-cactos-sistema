-- ============================================================
-- Migration 009: Agendamento pg_cron (se disponível)
-- SDD v5.0
-- ============================================================
-- NOTA: pg_cron requer plano Pro+ do Supabase.
-- Se não disponível, use o endpoint /api/cron/refresh-views como fallback.
-- Para habilitar: Supabase Dashboard → Database → Extensions → pg_cron

-- Verificar se pg_cron está disponível antes de agendar
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Refresh materialized views a cada 6 horas
    PERFORM cron.schedule(
      'refresh-compliance',
      '0 */6 * * *',
      'REFRESH MATERIALIZED VIEW CONCURRENTLY mv_client_compliance'
    );

    PERFORM cron.schedule(
      'refresh-overdue',
      '0 */6 * * *',
      'REFRESH MATERIALIZED VIEW CONCURRENTLY mv_overdue_summary'
    );

    -- Arquivamento automático de documentos todos os dias às 2h
    PERFORM cron.schedule(
      'auto-archive-documents',
      '0 2 * * *',
      'SELECT auto_archive_documents()'
    );

    RAISE NOTICE 'pg_cron: 3 jobs agendados com sucesso';
  ELSE
    RAISE NOTICE 'pg_cron não disponível. Use /api/cron/refresh-views como fallback.';
  END IF;
END;
$$;
