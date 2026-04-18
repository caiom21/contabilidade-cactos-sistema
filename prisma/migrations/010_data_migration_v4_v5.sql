-- ============================================================
-- Migration 010: Migração de Dados de Produção (v4 -> v5)
-- Objetivo: Mover dados legados para a nova estrutura de Portfólios e Categorias
-- ============================================================

DO $$
DECLARE
    v_portfolio_id UUID;
    v_admin_id UUID;
BEGIN
    -- 1. Criar Portfólio Geral (se não existir)
    INSERT INTO client_portfolios (name, description, is_active)
    VALUES ('Carteira Geral (Migração)', 'Portfólio automático para migração de dados v4 -> v5', true)
    ON CONFLICT DO NOTHING
    RETURNING id INTO v_portfolio_id;

    -- Se já existia, pegar o ID
    IF v_portfolio_id IS NULL THEN
        SELECT id INTO v_portfolio_id FROM client_portfolios WHERE name = 'Carteira Geral (Migração)' LIMIT 1;
    END IF;

    -- 2. Associar todos os clientes existentes à Carteira Geral
    INSERT INTO client_portfolio_assignments (portfolio_id, client_id, assigned_at)
    SELECT v_portfolio_id, id, now()
    FROM clients
    ON CONFLICT DO NOTHING;

    -- 3. Adicionar todos os usuários ativos como membros da Carteira Geral
    -- Permissão MANAGE para garantir que ninguém perca acesso
    INSERT INTO portfolio_members (portfolio_id, user_id, permission_level)
    SELECT v_portfolio_id, id, 'MANAGE'
    FROM users
    WHERE is_active = true
    ON CONFLICT DO NOTHING;

    -- 4. Refinar Mapeamento de Categorias de Documentos
    -- (Complentando a migration 002 caso algo tenha faltado)
    
    -- FGTS -> TRAB.FGTS
    UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'TRAB.FGTS')
    WHERE document_type = 'FGTS' AND category_id IS NULL;

    -- NF -> FISCAL.NF
    UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'FISCAL.NF')
    WHERE document_type = 'NF' AND category_id IS NULL;

    -- ICMS -> FISCAL.ICMS
    UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'FISCAL.ICMS')
    WHERE document_type = 'ICMS' AND category_id IS NULL;

    -- CERT -> CERT.CND
    UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'CERT.CND')
    WHERE document_type = 'CERT' AND category_id IS NULL;

    -- 5. Enriquecer Audit Logs com resource_id (Onde possível)
    
    -- Logs de Categoria (baseado no JSON de detalhes se existir)
    -- Logs de Documentos
    -- Este passo é opcional e depende da estrutura anterior dos detalhes
    
    RAISE NOTICE 'Migração de dados v4 -> v5 concluída com sucesso.';
END $$;
