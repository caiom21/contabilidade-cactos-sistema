-- ============================================================
-- Migration 002: Taxonomia Hierárquica de Documentos (3 níveis)
-- SDD v5.0
-- ============================================================

-- Tabela de Categorias Hierárquicas
CREATE TABLE IF NOT EXISTS document_categories (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code              VARCHAR(20) NOT NULL UNIQUE,
  name              VARCHAR(100) NOT NULL,
  description       TEXT,
  parent_id         UUID REFERENCES document_categories(id) ON DELETE RESTRICT,
  level             SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 3),
  required_metadata JSONB DEFAULT '{}',
  retention_years   INT NOT NULL DEFAULT 5,
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_categories_parent ON document_categories(parent_id);
CREATE INDEX idx_categories_code ON document_categories(code);

-- ============================================================
-- SEED: Taxonomia Hierárquica Padrão
-- ============================================================

-- Nível 1: Categorias Raiz
INSERT INTO document_categories (code, name, description, level, retention_years) VALUES
  ('FISCAL',       'Fiscal',         'Documentos fiscais e tributários',     1, 5),
  ('TRABALHISTA',  'Trabalhista',    'Documentos trabalhistas e previdenciários', 1, 10),
  ('CONTABIL',     'Contábil',       'Documentos contábeis e financeiros',   1, 10),
  ('SOCIETARIO',   'Societário',     'Documentos societários e contratuais', 1, 20),
  ('CERTIDOES',    'Certidões',      'Certidões e comprovantes de regularidade', 1, 5);

-- Nível 2: Subcategorias
INSERT INTO document_categories (code, name, description, parent_id, level, retention_years, required_metadata) VALUES
  ('FISCAL.NF',     'Notas Fiscais',       'Notas fiscais de entrada e saída', (SELECT id FROM document_categories WHERE code = 'FISCAL'), 2, 5, '{"fields": ["numero_nf", "valor_total"]}'),
  ('FISCAL.ICMS',   'ICMS',                'Guias e declarações de ICMS',      (SELECT id FROM document_categories WHERE code = 'FISCAL'), 2, 5, '{"fields": ["uf", "periodo"]}'),
  ('FISCAL.ISS',    'ISS',                 'Guias de ISS',                     (SELECT id FROM document_categories WHERE code = 'FISCAL'), 2, 5, '{"fields": ["municipio"]}'),
  ('FISCAL.IRPJ',   'IRPJ/CSLL',          'Imposto de Renda PJ e CSLL',      (SELECT id FROM document_categories WHERE code = 'FISCAL'), 2, 5, '{}'),
  ('TRAB.FGTS',     'FGTS',                'Guias e comprovantes de FGTS',     (SELECT id FROM document_categories WHERE code = 'TRABALHISTA'), 2, 10, '{"fields": ["competencia_ref"]}'),
  ('TRAB.FOLHA',    'Folha de Pagamento',  'Folha de pagamento e holerites',   (SELECT id FROM document_categories WHERE code = 'TRABALHISTA'), 2, 10, '{}'),
  ('TRAB.INSS',     'INSS',                'Guias e GPS previdenciárias',      (SELECT id FROM document_categories WHERE code = 'TRABALHISTA'), 2, 10, '{}'),
  ('CONT.BALANC',   'Balanço Patrimonial', 'Balanço e demonstrativos',         (SELECT id FROM document_categories WHERE code = 'CONTABIL'), 2, 10, '{}'),
  ('CONT.DRE',      'DRE',                 'Demonstração de Resultado',        (SELECT id FROM document_categories WHERE code = 'CONTABIL'), 2, 10, '{}'),
  ('SOC.CONTRATO',  'Contrato Social',     'Contrato e alterações societárias', (SELECT id FROM document_categories WHERE code = 'SOCIETARIO'), 2, 20, '{}'),
  ('CERT.CND',      'CND Federal',         'Certidão Negativa de Débitos',     (SELECT id FROM document_categories WHERE code = 'CERTIDOES'), 2, 1, '{"fields": ["validade"]}'),
  ('CERT.FGTS',     'CRF FGTS',            'Certificado de Regularidade FGTS', (SELECT id FROM document_categories WHERE code = 'CERTIDOES'), 2, 1, '{"fields": ["validade"]}');

-- Nível 3: Sub-subcategorias
INSERT INTO document_categories (code, name, description, parent_id, level, retention_years) VALUES
  ('FISCAL.NF.ENT',  'NF Entrada',   'Notas fiscais de entrada/compra',  (SELECT id FROM document_categories WHERE code = 'FISCAL.NF'), 3, 5),
  ('FISCAL.NF.SAI',  'NF Saída',     'Notas fiscais de saída/venda',     (SELECT id FROM document_categories WHERE code = 'FISCAL.NF'), 3, 5),
  ('FISCAL.NF.SERV', 'NFS-e',        'Notas fiscais de serviço',         (SELECT id FROM document_categories WHERE code = 'FISCAL.NF'), 3, 5);

-- ============================================================
-- Adicionar category_id na tabela documents
-- ============================================================
ALTER TABLE documents ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES document_categories(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category_id);

-- ============================================================
-- Migrar dados existentes: document_type → category_id
-- ============================================================
UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'TRAB.FGTS') WHERE document_type = 'FGTS' AND category_id IS NULL;
UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'FISCAL.NF') WHERE document_type = 'NF' AND category_id IS NULL;
UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'FISCAL.ICMS') WHERE document_type = 'ICMS' AND category_id IS NULL;
UPDATE documents SET category_id = (SELECT id FROM document_categories WHERE code = 'CERT.CND') WHERE document_type = 'CERT' AND category_id IS NULL;
-- OUTROS ficam sem categoria específica por enquanto
