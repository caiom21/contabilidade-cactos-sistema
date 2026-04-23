-- ============================================================
-- SEED DE DESENVOLVIMENTO (v5.0) — Contabilidade Cactos
-- Objetivo: Consolidar dados de teste, multitenancy e cálculos.
-- ============================================================

BEGIN;

-- ── 1. LIMPEZA (OPCIONAL/COMENTADA) ───────────────────────────────────
-- TRUNCATE users, clients, documents, client_portfolios CASCADE;

-- ── 2. USUÁRIOS E SEGURANÇA ──────────────────────────────────────────
-- Hashes Bcrypt reais (Salt Rounds = 12)
INSERT INTO users (id, email, password_hash, name, role, is_active, mfa_enabled, mfa_secret) VALUES
-- Carlos Admin (Admin)
(
  'user-admin-carlos-0001-000000', 
  'carlos.admin@cactos.com.br', 
  '$2b$12$p49G7/nw6JiByDUVSfjHC.Gy6WtpJE1StYPe69vn6SE/auryaKCnq', 
  'Carlos Admin', 
  'ADMIN', 
  true, true, 'JBSWY3DPEHPK3PXP'
),
-- Roberto Lead (Contador/Lead)
(
  'user-lead-roberto-0002-000000', 
  'roberto.lead@cactos.com.br', 
  '$2b$12$XB4FUv619g8YAbPtkSBhfuRHfoJKdHY9abiUTUEQiM6V9zFSuewTy', 
  'Roberto Lead', 
  'ACCOUNTANT', 
  true, false, null
),
-- Fernanda Contador (Contador)
(
  'user-cont-fernanda-0003-00000', 
  'fernanda.cont@cactos.com.br', 
  '$2b$12$ElPKIopqpkSEyVbQq6QfH.CEe6D.NVsOtoUymTRB1dwhtFDF1UjZC', 
  'Fernanda Contador', 
  'ACCOUNTANT', 
  true, false, null
),
-- Bruno Auxiliar (Auxiliar)
(
  'user-aux-bruno-000004-0000000', 
  'bruno.aux@cactos.com.br', 
  '$2b$12$JImSBh9PhqgrPylXDxcRH.XUkn47Cs3EvyM6kBMtP4sIU4X1gNf3G', 
  'Bruno Auxiliar', 
  'AUXILIARY', 
  true, false, null
)
ON CONFLICT (id) DO NOTHING;

-- ── 3. CARTEIRAS DE CLIENTES ─────────────────────────────────────────
INSERT INTO client_portfolios (id, name, description, owner_user_id, is_active) VALUES
(
  'port-aaaa-varejo-0001-000000', 
  'Carteira Varejo (A)', 
  'Carteira de clientes do setor de varejo e comércio.', 
  'user-admin-carlos-0001-000000', 
  true
),
(
  'port-bbbb-tecnol-0002-000000', 
  'Carteira Tecnologia (B)', 
  'Carteira de clientes do setor de tecnologia e serviços digitais.', 
  'user-admin-carlos-0001-000000', 
  true
)
ON CONFLICT (id) DO NOTHING;

-- ── 4. MEMBROS DAS CARTEIRAS ─────────────────────────────────────────
INSERT INTO portfolio_members (id, portfolio_id, user_id, permission_level, granted_by) VALUES
-- Roberto: Lead da Carteira A
(
  'memb-roberto-port-a-0001', 
  'port-aaaa-varejo-0001-000000', 
  'user-lead-roberto-0002-000000', 
  'MANAGE', 
  'user-admin-carlos-0001-000000'
),
-- Fernanda: Contador da Carteira B
(
  'memb-fernanda-port-b-0002', 
  'port-bbbb-tecnol-0002-000000', 
  'user-cont-fernanda-0003-00000', 
  'MANAGE', 
  'user-admin-carlos-0001-000000'
),
-- Bruno: Auxiliar na Carteira A
(
  'memb-bruno-port-a-0003', 
  'port-aaaa-varejo-0001-000000', 
  'user-aux-bruno-000004-0000000', 
  'VIEW', 
  'user-lead-roberto-0002-000000'
)
ON CONFLICT (id) DO NOTHING;

-- ── 5. CLIENTES ──────────────────────────────────────────────────────
INSERT INTO clients (id, cnpj, nome_razao_social, nome_fantasia, email, telefone, responsible_user_id) VALUES
(
  'clie-aaaa-alfa-0001-00000000', 
  '11222333000144', 
  'Empresa Alfa Comércio Ltda', 
  'Alfa Comércio', 
  'contato@alfa.com.br', 
  '11999998888', 
  'user-lead-roberto-0002-000000'
),
(
  'clie-bbbb-beta-0002-00000000', 
  '22333444000155', 
  'Tech Beta Soluções S/A', 
  'Tech Beta', 
  'admin@techbeta.io', 
  '11888887777', 
  'user-cont-fernanda-0003-00000'
)
ON CONFLICT (id) DO NOTHING;

-- Atribuição de Carteiras
INSERT INTO client_portfolio_assignments (portfolio_id, client_id, assigned_by) VALUES
('port-aaaa-varejo-0001-000000', 'clie-aaaa-alfa-0001-00000000', 'user-admin-carlos-0001-000000'),
('port-bbbb-tecnol-0002-000000', 'clie-bbbb-beta-0002-00000000', 'user-admin-carlos-0001-000000')
ON CONFLICT (portfolio_id, client_id) DO NOTHING;

-- ── 6. REGRAS TRIBUTÁRIAS ────────────────────────────────────────────
INSERT INTO tax_rule_versions (id, rule_code, name, description, formula, valid_from, created_by) VALUES
(
  'taxrule-simples-faixa2-2025-00', 
  'SIMPLES_NACIONAL_F2_2025', 
  'Simples Nacional Faixa 2 (2025)', 
  'Alíquota para empresas de comércio com faturamento anual entre R$ 180k e R$ 360k.', 
  '{"base_calculation": "fat_mensal", "rate_bps": 730, "deduction_centavos": 0}', 
  '2025-01-01', 
  'user-admin-carlos-0001-000000'
)
ON CONFLICT (id) DO NOTHING;

-- ── 7. PLANILHA DE CÁLCULO ──────────────────────────────────────────
INSERT INTO calculation_sheets (id, client_id, competencia, tax_rule_version_id, base_value, calculated_tax, applied_formula, status, created_by) VALUES
(
  'calc-aaaa-alfa-0001-032025-0000', 
  'clie-aaaa-alfa-0001-00000000', 
  '2025-03-01', 
  'taxrule-simples-faixa2-2025-00', 
  10000000, 
  730000, 
  '{"regime": "SIMPLES_NACIONAL", "faixa": 2, "aliquota_bps": 730, "aplicado_em": "2025-03-14T14:30:00Z"}', 
  'DRAFT', 
  'user-cont-fernanda-0003-00000'
)
ON CONFLICT (id) DO NOTHING;

-- ── 8. DOCUMENTOS MOCK ──────────────────────────────────────────────
INSERT INTO documents (id, client_id, uploaded_by_id, category_id, file_name, storage_path, file_size, mime_type, competencia, due_date, status, extra_metadata) VALUES
-- Guia FGTS (Empresa Alfa)
(
  'doc-fgts-aaaa-0001-032025-0000', 
  'clie-aaaa-alfa-0001-00000000', 
  'user-lead-roberto-0002-000000', 
  (SELECT id FROM document_categories WHERE code = 'TRAB.FGTS'), 
  'guia_fgts_032025.pdf', 
  'clie-aaaa-alfa-0001-00000000/2025/03/doc-fgts-aaaa-0001-032025-0000.pdf', 
  245760, 'application/pdf', '2025-03-01', '2025-04-07', 'PENDENTE', 
  '{"competencia": "2025-03", "codigo_barras": "85890000001012345678901234567890123456789012", "valor_total": 1250.50}'
),
-- NF-e (Tech Beta)
(
  'doc-nfe-bbbb-0002-032025-00000', 
  'clie-bbbb-beta-0002-00000000', 
  'user-cont-fernanda-0003-00000', 
  (SELECT id FROM document_categories WHERE code = 'FISCAL.NF'), 
  'nfe_compra_001.xml', 
  'clie-bbbb-beta-0002-00000000/2025/03/doc-nfe-bbbb-0002-032025-00000.xml', 
  51200, 'application/xml', '2025-03-01', null, 'CONCLUIDO', 
  '{"numero_nfe": "000000001", "chave_acesso": "35250311222333000144550010000000011234567890", "cfop": "1102", "valor_total": 5000.00}'
),
-- CND (Empresa Alfa)
(
  'doc-cnd-cccc-0003-032025-00000', 
  'clie-aaaa-alfa-0001-00000000', 
  'user-lead-roberto-0002-000000', 
  (SELECT id FROM document_categories WHERE code = 'CERT.CND'), 
  'cnd_receita_federal.pdf', 
  'clie-aaaa-alfa-0001-00000000/2025/03/doc-cnd-cccc-0003-032025-00000.pdf', 
  102400, 'application/pdf', '2025-03-01', '2025-09-14', 'CONCLUIDO', 
  '{"orgao_emissor": "Receita Federal", "validade": "2025-09-14T23:59:59Z", "numero_certidao": "RFB-2025-999888"}'
)
ON CONFLICT (id) DO NOTHING;

-- ── 9. PERMISSÕES GRANULARES ─────────────────────────────────────────
INSERT INTO user_permissions (id, user_id, resource_type, resource_id, actions, granted_by) VALUES
-- Bruno: acesso FISCAL para Empresa Alfa
(
  'perm-bruno-fiscal-alfa-0001', 
  'user-aux-bruno-000004-0000000', 
  'CATEGORY', 
  (SELECT id FROM document_categories WHERE code = 'FISCAL'), 
  ARRAY['VIEW', 'UPLOAD', 'DOWNLOAD'], 
  'user-lead-roberto-0002-000000'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- ── VERIFICAÇÃO FINAL ────────────────────────────────────────────────
SELECT 
  (SELECT COUNT(*) FROM users) AS usuarios,
  (SELECT COUNT(*) FROM client_portfolios) AS carteiras,
  (SELECT COUNT(*) FROM portfolio_members) AS membros,
  (SELECT COUNT(*) FROM clients) AS clientes,
  (SELECT COUNT(*) FROM documents) AS documentos,
  (SELECT COUNT(*) FROM calculation_sheets) AS calculos,
  (SELECT COUNT(*) FROM user_permissions) AS permissoes;
