-- Atualizar o bucket para permitir mais tipos de arquivos ou remover restrições
update storage.buckets
set allowed_mime_types = null -- Define como null para permitir qualquer tipo, ou adicione os que desejar abaixo
where id = 'demand-attachments';

-- Caso prefira manter restrito mas incluir markdown e outros textos:
-- update storage.buckets 
-- set allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'application/xml', 'application/zip', 'text/markdown', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
-- where id = 'demand-attachments';
