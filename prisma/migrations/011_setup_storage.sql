-- ============================================================
-- Migration 011: Setup Supabase Storage Buckets (DML ONLY)
-- ============================================================

-- 1. Atualizar visibilidade dos buckets
-- Nota: Usamos DML (INSERT/UPDATE) porque não temos permissão de 'owner' 
-- para executar DDL (CREATE POLICY/ALTER TABLE) na schema 'storage'.

-- Definimos 'quarantine' como PUBLIC para permitir o lookup do cliente NextAuth.
-- Mantemos 'documents' como private pois o acesso será via Presigned URLs no backend.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('documents', 'documents', false, 52428800, '{application/pdf,application/xml,text/xml,image/jpeg,image/png}'),
  ('quarantine', 'quarantine', true, 52428800, NULL)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Tabela de Documentos (public.documents)
-- Aqui o usuário 'postgres' é o owner, então podemos gerenciar o RLS.
ALTER TABLE public.documents DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir tudo para documentos" ON public.documents;
CREATE POLICY "Permitir tudo para documentos"
ON public.documents FOR ALL TO public
USING (true)
WITH CHECK (true);
