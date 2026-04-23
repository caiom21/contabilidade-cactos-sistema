-- ============================================================
-- SEED SQL v5.0 (UUID Edition)
-- ============================================================

-- 1. USUÁRIOS
INSERT INTO users (id, email, name, password_hash, role, mfa_enabled, mfa_secret, is_active, updated_at) VALUES
('00000000-0000-4000-a000-000000000001', 'carlos.admin@cactos.com.br', 'Carlos Admin', '$2b$12$p49G7/nw6JiByDUVSfjHC.Gy6WtpJE1StYPe69vn6SE/auryaKCnq', 'ADMIN', true, 'JBSWY3DPEHPK3PXP', true, now()),
('00000000-0000-4000-a000-000000000002', 'roberto.lead@cactos.com.br', 'Roberto Lead', '$2b$12$XB4FUv619g8YAbPtkSBhfuRHfoJKdHY9abiUTUEQiM6V9zFSuewTy', 'ACCOUNTANT', false, null, true, now()),
('00000000-0000-4000-a000-000000000003', 'fernanda.cont@cactos.com.br', 'Fernanda Contador', '$2b$12$ElPKIopqpkSEyVbQq6QfH.CEe6D.NVsOtoUymTRB1dwhtFDF1UjZC', 'ACCOUNTANT', false, null, true, now()),
('00000000-0000-4000-a000-000000000004', 'bruno.aux@cactos.com.br', 'Bruno Auxiliar', '$2b$12$JImSBh9PhqgrPylXDxcRH.XUkn47Cs3EvyM6kBMtP4sIU4X1gNf3G', 'AUXILIARY', false, null, true, now())
ON CONFLICT (id) DO NOTHING;

-- 2. CARTEIRAS (Portfolios)
INSERT INTO client_portfolios (id, name, description, owner_user_id, is_active, updated_at) VALUES
('00000000-0000-4000-b000-000000000001', 'Carteira Varejo (A)', 'Setor de varejo e comércio.', '00000000-0000-4000-a000-000000000001', true, now()),
('00000000-0000-4000-b000-000000000002', 'Carteira Tecnologia (B)', 'Setor de tecnologia e serviços digitais.', '00000000-0000-4000-a000-000000000001', true, now())
ON CONFLICT (id) DO NOTHING;

-- 3. MEMBROS DE CARTEIRA
INSERT INTO portfolio_members (id, portfolio_id, user_id, permission_level, granted_by) VALUES
(gen_random_uuid(), '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002', 'MANAGE', '00000000-0000-4000-a000-000000000001'),
(gen_random_uuid(), '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000003', 'MANAGE', '00000000-0000-4000-a000-000000000001'),
(gen_random_uuid(), '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000004', 'VIEW', '00000000-0000-4000-a000-000000000002')
ON CONFLICT (portfolio_id, user_id) DO NOTHING;

-- 4. CLIENTES
INSERT INTO clients (id, cnpj, nome_razao_social, nome_fantasia, email, telefone, responsible_user_id, is_active, updated_at) VALUES
('00000000-0000-4000-c000-000000000001', '11222333000144', 'Empresa Alfa Comércio Ltda', 'Alfa Comércio', 'contato@alfa.com.br', '11999998888', '00000000-0000-4000-a000-000000000002', true, now()),
('00000000-0000-4000-c000-000000000002', '22333444000155', 'Tech Beta Soluções S/A', 'Tech Beta', 'admin@techbeta.io', '11888887777', '00000000-0000-4000-a000-000000000003', true, now())
ON CONFLICT (id) DO NOTHING;

-- Associação ao Portfólio
INSERT INTO client_portfolio_assignments (portfolio_id, client_id, assigned_by, assigned_at) VALUES
('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000001', now()),
('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000001', now())
ON CONFLICT (portfolio_id, client_id) DO NOTHING;

-- 5. REGRAS TRIBUTÁRIAS
INSERT INTO tax_rule_versions (id, rule_code, name, description, formula, valid_from, created_by) VALUES
('00000000-0000-4000-d000-000000000001', 'SIMPLES_NACIONAL_F2_2025', 'Simples Nacional Faixa 2 (2025)', 'Alíquota para empresas de comércio...', '{"rate_bps": 730}', '2025-01-01', '00000000-0000-4000-a000-000000000001')
ON CONFLICT (id) DO NOTHING;

-- 6. TAXONOMIA (DOCUMENT CATEGORIES)
INSERT INTO document_categories (id, code, name, level, retention_years, is_active) VALUES
('00000000-0000-4000-1000-000000000001', 'TRAB', 'Trabalhista', 1, 10, true),
('00000000-0000-4000-1000-000000000002', 'TRAB.FGTS', 'FGTS', 2, 10, true),
('00000000-0000-4000-1000-000000000003', 'FISCAL', 'Fiscal', 1, 5, true),
('00000000-0000-4000-1000-000000000004', 'FISCAL.NF', 'Notas Fiscais', 2, 5, true)
ON CONFLICT (code) DO NOTHING;

UPDATE document_categories SET parent_id = '00000000-0000-4000-1000-000000000001' WHERE code = 'TRAB.FGTS';
UPDATE document_categories SET parent_id = '00000000-0000-4000-1000-000000000003' WHERE code = 'FISCAL.NF';

-- 7. DOCUMENTOS
INSERT INTO documents (id, file_name, file_size, mime_type, storage_path, document_type, status, competencia, due_date, client_id, uploaded_by_id, category_id, updated_at) VALUES
('00000000-0000-4000-f000-000000000001', 'guia_fgts.pdf', 245760, 'application/pdf', 'alfa/fgts.pdf', 'FGTS', 'PENDENTE', '2025-03-01', '2025-04-07', '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002', '00000000-0000-4000-1000-000000000002', now())
ON CONFLICT (id) DO NOTHING;
