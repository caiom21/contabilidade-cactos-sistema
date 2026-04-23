# Segurança e Storage (v6.0)

Estratégias de proteção de dados, isolamento de arquivos e controle de acesso.

## 📁 Fluxo de Storage: Quarentena e Scan
Para garantir a integridade dos servidores, todos os documentos passam por um estágio de quarentena.

1. **Upload**: O arquivo é enviado inicialmente para o bucket `quarantine`.
2. **Scan**: Uma Edge Function configurada com antivírus (ClamAV) processa o arquivo.
3. **Mover**: 
    - Se **LIMPO**: O arquivo é movido para o bucket `documents`.
    - Se **INFECTADO**: O log de segurança é disparado e o arquivo é deletado imediatamente.

## 🛡️ Row Level Security (RLS) - Storage
Configuração de acesso no banco de dados para o schema `storage`.

| Bucket | Ação | Role | Condição |
| :--- | :--- | :--- | :--- |
| `documents` | `INSERT` | `authenticated` | `bucket_id = 'documents'` |
| `documents` | `SELECT` | `authenticated` | `bucket_id = 'documents'` |
| `quarantine`| `INSERT` | `authenticated` | `bucket_id = 'quarantine'` |
| `*` | `ALL` | `service_role` | `true` (Acesso Total) |

> [!IMPORTANT]
> Todo acesso do usuário final ao bucket `documents` deve ser feito via **Signed URLs** com expiração de 15 minutos (900s).

## 🏛️ RBAC e Exceções Administrativas
As permissões são validadas através da função `hasPermission` em `rbac.ts`.

### Exceção de Suporte (MFA)
Para evitar que usuários VIP ("patente alta") fiquem trancados fora do sistema por perda do token MFA, administradores (`ADMIN`) têm permissão de **READ** sobre o campo `mfaSecret` na página de gestão de usuários. 
- **Auditoria**: Cada visualização do segredo é registrada no `audit_log`.

---
*Referência: regras/seguranca-e-protecao-de-dados.md*
