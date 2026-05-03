---
tipo: schema
modulo: onboarding
tecnologia: Prisma, NextAuth, Argon2
tags: [Security, RBAC, MFA, Auth]
---
# [[Usuario_Authentication]]

## Objetivo
Especificar o modelo de usuário, garantindo criptografia de senhas padrão de mercado, recuperação segura de MFA e isolamento multitenant.

## Mecânica Técnica

- **Entradas:**
  - `email` (String, única, lowercase).
  - `role` (Enum: `ADMIN`, `ACCOUNTANT`, `AUXILIARY`).
  - `mfaSecret` (String Base32) e `mfaEnabled` (Boolean).
- **Lógica/Matemática:**
  - **Autenticação:** O NextAuth v5 atua junto com hashing Argon2id (Parâmetros: Memory 64MB, Time 3, Parallelism 4).
  - **RBAC (Role-Based Access Control):** Ações controladas via matriz: Administradores possuem super poderes, enquanto Contadores enxergam a carteira ("Own") e acessam documentos de clientes.
- **Segurança:**
  - `mfaSecret` é altamente blindado: não é retornado na API `GET /api/users` a menos que o solicitante tenha `role === ADMIN`. É gerado na memória durante o onboarding.
  - **Isolamento de Banco:** Controle PL/pgSQL com funções como `user_can_access_client(user_id, client_id)`.
- **Aplicações:**
  - Middleware de autenticação (`withAuth`), gerenciamento de usuários e onboarding administrativo.

## Relacionamentos
- **Regra:** [[Blindagem_Global_UUID]]
- **Dependência Técnica:** [[NextAuth_Credentials]]
- **Schema:** [[Prisma_User]]
