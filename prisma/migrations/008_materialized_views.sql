-- ============================================================
-- Migration 008: Materialized Views (Performance Dashboard)
-- SDD v5.0
-- ============================================================

-- ============================================================
-- mv_client_compliance: Visão de compliance por cliente
-- Agrega: total docs, % em dia, docs vencidos, último upload
-- ============================================================
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_client_compliance AS
SELECT
  c.id AS client_id,
  c.nome_razao_social,
  c.cnpj,
  COUNT(d.id) AS total_documents,
  COUNT(d.id) FILTER (WHERE d.status = 'CONCLUIDO') AS completed_documents,
  COUNT(d.id) FILTER (WHERE d.status = 'VENCIDO' OR (d.due_date < now() AND d.status NOT IN ('CONCLUIDO'))) AS overdue_documents,
  COUNT(d.id) FILTER (WHERE d.due_date BETWEEN now() AND now() + interval '7 days' AND d.status NOT IN ('CONCLUIDO')) AS expiring_soon,
  CASE
    WHEN COUNT(d.id) > 0
    THEN ROUND((COUNT(d.id) FILTER (WHERE d.status = 'CONCLUIDO')::numeric / COUNT(d.id)) * 100, 1)
    ELSE 100
  END AS compliance_pct,
  MAX(d.created_at) AS last_upload_at
FROM clients c
LEFT JOIN documents d ON d.client_id = c.id AND d.archived = false
WHERE c.is_active = true
GROUP BY c.id, c.nome_razao_social, c.cnpj;

-- Unique index necessário para REFRESH CONCURRENTLY
CREATE UNIQUE INDEX IF NOT EXISTS uix_mv_client_compliance ON mv_client_compliance(client_id);

-- ============================================================
-- mv_overdue_summary: Resumo de documentos vencidos
-- Agrupado por categoria, cliente, dias de atraso
-- ============================================================
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_overdue_summary AS
SELECT
  d.id AS document_id,
  d.file_name,
  d.due_date,
  d.client_id,
  c.nome_razao_social AS client_name,
  c.cnpj AS client_cnpj,
  d.category_id,
  dc.code AS category_code,
  dc.name AS category_name,
  EXTRACT(DAY FROM (now() - d.due_date))::int AS days_overdue,
  d.status
FROM documents d
JOIN clients c ON c.id = d.client_id
LEFT JOIN document_categories dc ON dc.id = d.category_id
WHERE d.due_date < now()
  AND d.status NOT IN ('CONCLUIDO')
  AND d.archived = false
ORDER BY d.due_date ASC;

CREATE UNIQUE INDEX IF NOT EXISTS uix_mv_overdue_summary ON mv_overdue_summary(document_id);

-- Initial refresh
REFRESH MATERIALIZED VIEW mv_client_compliance;
REFRESH MATERIALIZED VIEW mv_overdue_summary;
