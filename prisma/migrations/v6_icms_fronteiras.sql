-- ============================================================
-- Migration 010: Regras de ICMS Fronteira
-- SDD v5.0 — Integração Planilha Marli Santiago
-- ============================================================

INSERT INTO tax_rule_versions (id, rule_code, name, description, formula, valid_from, created_at)
VALUES 
  (
    gen_random_uuid(), 
    'ICMS_ANTECIPADO_SN', 
    'ICMS Antecipado - Simples Nacional', 
    'Cálculo de antecipação para empresas do Simples Nacional (Diferença entre Alíquota Interna e Interestadual)', 
    '{"type": "frontier_sn", "aliq_interna": 18, "aliq_inter": 12}', 
    '2024-01-01', 
    now()
  ),
  (
    gen_random_uuid(), 
    'ICMS_ANTECIPADO_NORMAL', 
    'ICMS Antecipado - Produtos Normais', 
    'Cálculo de antecipação para regime normal com MVA e Crédito de Origem', 
    '{"type": "frontier_normal", "aliq_interna": 18, "aliq_inter": 12, "mva_percent": 40}', 
    '2024-01-01', 
    now()
  ),
  (
    gen_random_uuid(), 
    'ICMS_ST_FRONTEIRA', 
    'ICMS ST Fronteira', 
    'Substituição Tributária na fronteira com MVA e Redução de Base', 
    '{"type": "frontier_st", "aliq_interna": 18, "mva_percent": 50, "reducao_base": 0}', 
    '2024-01-01', 
    now()
  ),
  (
    gen_random_uuid(), 
    'ICMS_DIFAL', 
    'ICMS DIFAL - Ativo Fixo / Consumo', 
    'Diferencial de Alíquota para bens de capital ou consumo final', 
    '{"type": "frontier_difal", "aliq_interna": 18, "aliq_inter": 12}', 
    '2024-01-01', 
    now()
  );
