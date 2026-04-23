# Entidade: Usuário (User)

Especificação técnica do modelo de usuário, incluindo segurança, autenticação e permissões.

## 🗄️ Schema (Prisma)
- **ID**: UUID v4 (Nativo).
- **Email**: Único, lowercase.
- **Role**: `ADMIN`, `ACCOUNTANT`, `AUXILIARY`.
- **MFA**:
  - `mfaEnabled`: Boolean.
  - `mfaSecret`: Base32 string (ex: `JBSWY3DPEHPK3PXP`).
- **Status**: `isActive` (Soft delete para manter integridade de auditoria).

## 🔑 Segurança
- **Hashing**: Argon2id (Padrão OWASP 2024).
  - Memory: 64MB.
  - Time: 3.
  - Parallelism: 4.
- **Autenticação**: NextAuth v5 com CredentialsProvider.
- **MFA Recovery (Protocolo Admin)**: 
    - Para fins de suporte e recuperação de conta, usuários com papel `ADMIN` têm visibilidade dos campos `mfaSecret` na interface administrativa.
    - **Proteção de API**: O campo `mfaSecret` é filtrado na camada de API (`GET /api/users`) e só é incluído no JSON de resposta se o usuário logado tiver explicitamente a role `ADMIN`.
    - **Interface**: Implementado com mecanismo de "Revelação sob demanda" (Eye Icon) para evitar exposição acidental e log de auditoria associado à visualização.

## 🏛️ RBAC (Role-Based Access Control)
As permissões são granulares e validadas via middleware `withAuth`. O sistema utiliza uma matriz de controle definida em `src/types/rbac.ts`.

| Recurso | Ação | ADMIN | ACCOUNTANT | AUXILIARY |
| :--- | :--- | :---: | :---: | :---: |
| **USER** | READ/CREATE/ALL | ✅ | ✅ (Read) | ❌ |
| **CLIENT** | CREATE/UPDATE | ✅ | ✅ | ❌ |
| **CLIENT** | READ | ✅ | ✅ | ✅ |
| **DOCUMENT** | CREATE/DOWNLOAD | ✅ | ✅ | ✅ |
| **DOCUMENT** | DELETE | ✅ | ❌ | ❌ |
| **CALCULATION** | ALL/APPROVE | ✅ | ✅ | ❌ |
| **PORTFOLIO** | MANAGE | ✅ | ✅ (Own) | 👀 |

> [!NOTE]
> O papel `ACCOUNTANT` tem permissão de leitura de usuários para facilitar a colaboração em carteiras compartilhadas, conforme definido na v6.0 da arquitetura.

## 🛠️ Funções de Banco (Isolamento)
Além do middleware, o banco de dados implementa funções PL/pgSQL para garantir o isolamento multitenant:
- `user_can_access_client(user_id, client_id)`: Validação central de acesso a clientes.
- `check_document_permission(user_id, doc_id, action)`: Validação granular por documento e categoria.

---
*Referência: SDD_Contabilidade_Cactos_v2.docx e rules/financeiro.md*
