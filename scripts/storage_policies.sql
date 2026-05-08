-- 1. Garantir que o bucket existe e é privado
insert into storage.buckets (id, name, public)
values ('demand-attachments', 'demand-attachments', false)
on conflict (id) do nothing;

-- 2. Limpar políticas antigas para evitar duplicidade
drop policy if exists "Allow authenticated uploads" on storage.objects;
drop policy if exists "Allow authenticated selects" on storage.objects;
drop policy if exists "Allow authenticated updates" on storage.objects;
drop policy if exists "Allow authenticated deletes" on storage.objects;

-- 3. Permitir Upload (INSERT)
create policy "Allow authenticated uploads"
on storage.objects for insert
to authenticated
with check (bucket_id = 'demand-attachments');

-- 4. Permitir Visualização (SELECT)
-- Necessário para que o cliente consiga metadados e listagem
create policy "Allow authenticated selects"
on storage.objects for select
to authenticated
using (bucket_id = 'demand-attachments');

-- 5. Permitir Atualização (UPDATE)
-- Crucial para a função 'upsert' usada no código (sobrescrever arquivos)
create policy "Allow authenticated updates"
on storage.objects for update
to authenticated
using (bucket_id = 'demand-attachments')
with check (bucket_id = 'demand-attachments');

-- 6. Permitir Deleção (DELETE)
create policy "Allow authenticated deletes"
on storage.objects for delete
to authenticated
using (bucket_id = 'demand-attachments');
