# Configuração de Login Oficial (Travada)

**Data de Travamento**: 23 de Abril de 2026
**Referência**: SDD_Testes_Cactos_v1.md
**Status**: 🔒 IMUTÁVEL

## Usuários e Credenciais Dev

| Usuário | E-mail | Senha (Texto) | Role | MFA |
| :--- | :--- | :--- | :--- | :--- |
| **Carlos Admin** | admin@cactos.com.br | `CactosAdmin@2025!` | ADMIN | ✅ Ativo |
| **Roberto Lead** | r.lead@cactos.com.br | `CactosLead@2025!` | ACCOUNTANT | ❌ Inativo |
| **Fernanda Cont** | f.cont@cactos.com.br | `CactosCont@2025!` | ACCOUNTANT | ❌ Inativo |
| **Bruno Aux** | b.aux@cactos.com.br | `CactosAux@2025!` | AUXILIARY | ❌ Inativo |

## Detalhes do MFA
- **Usuário**: admin@cactos.com.br
- **MFA Secret**: `JBSWY3DPEHPK3PXP`
- **Algoritmo**: TOTP (6 dígitos)

## Regras de Segurança
- Nunca alterar estas credenciais sem pedido expresso do usuário.
- O Seed deve sempre refletir exatamente os IDs mockados (`user-admin-carlos-...`).
- O MFA do Admin deve permanecer ativo para validação de fluxos de segurança.

---
*Nota gerada por Antigravity AI em cumprimento ao protocolo de estabilização v6.0.*
