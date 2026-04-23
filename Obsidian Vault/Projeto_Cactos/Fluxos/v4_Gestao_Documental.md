# SDD v4.0 — Gestão Avançada de Documentos & Storage

Essa versão introduziu a camada de persistência e segurança para documentos, movendo o sistema para uma arquitetura baseada em Storage (Supabase) com validação de segurança ativa.

## 🛡️ Camada de Segurança (Presigned URLs)
- **TTL Estrito**: 900 segundos (15 minutos).
- **Regra**: Todo acesso a documentos deve ser feito via URL temporária gerada no servidor.
- **Implementation**: `supabase.storage.from('documents').createSignedUrl(path, 900)`.

## 🦠 Scan de Antivírus
- **Bucket Ingestão**: Os arquivos entram em um bucket de `quarantine`.
- **Edge Function**: O upload dispara um trigger de scan (ClamAV).
- **Estados**:
  - `scanning`: Verificação em andamento.
  - `clean`: Movido para bucket `documents` e disponível para `PENDENTE`.
  - `infected`: Arquivo deletado e registro marcado como `VIRUS_DETECTED`.

## 📄 Versionamento
- Todo documento suporta múltiplas versões via campo `version_of`.
- Identificadores UUID nativos garantem consistência entre o banco e o storage path.

## 🛠️ Checklist de Implementação
- [x] Buckets `documents` e `quarantine` configurados.
- [x] TTL de 900s forçado via backend.
- [x] Integração com `tus-js-client` para uploads grandes.

---
*Referência: SDD_Contabilidade_Cactos_v4.docx*
