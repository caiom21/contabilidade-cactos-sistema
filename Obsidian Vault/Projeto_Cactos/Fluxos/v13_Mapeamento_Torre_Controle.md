# Mapeamento de Rotas e Torre de Controle (v11.0 Autônoma)

Este documento reflete a arquitetura atualizada do sistema Cactos, incorporando a **Auditoria Autônoma** e a **Torre de Controle (Delta Sync)**. Detalha a função de cada interface, quem possui acesso (RBAC) e quais tabelas do banco de dados (Prisma) são manipuladas em cada rota.

---

## 🖥️ Telas de Interface (Frontend - `src/app`)

| Página | Função | Acesso (RBAC) | Tabelas Relacionadas (Prisma) |
|--------|--------|---------------|-------------------------------|
| `/dashboard` | Painel central com estatísticas e volume de notas pendentes. | `ADMIN`, `CONTADOR`, `CLIENTE` | `Document`, `AuditLog` |
| `/clientes` | Listagem global ou por carteira das empresas clientes. | `ADMIN`, `CONTADOR` | `Client`, `Portfolio` |
| `/clientes/novo` | **Wizard de Onboarding:** Cadastro + Upload do A1 + Ativação da SEFAZ. | `ADMIN`, `CONTADOR` | `Client`, `ClientConfiguration`, `DigitalCertificate` |
| `/clientes/[id]` | Perfil detalhado, saúde do certificado A1 e gestão de benefícios tributários. | `ADMIN`, `CONTADOR` | `Client`, `ClientTaxBenefit`, `DigitalCertificate` |
| `/documentos` | **Torre de Controle:** Seleção de cliente, filtro de data e gatilho de **Sincronização SEFAZ** via A1. | `ADMIN`, `CONTADOR` | `Client`, `Document`, `ClientConfiguration` |
| `/documentos/auditoria` | **Dashboard de Auditoria:** Painel *Just-in-Time* com divergências ($\Delta$ ICMS) e teses de recuperação. | `ADMIN`, `CONTADOR` | `Document`, `AuditLog`, `TaxRule` |
| `/documentos/[id]` | Visão detalhada do XML vs Motor Cactos (Triple Comparison) e botão de download. | `ADMIN`, `CONTADOR`, `CLIENTE` | `Document`, `AuditLog` |
| `/calculos` | Planilhas de apuração mensal (ICMS-ST, DIFAL) agrupadas por empresa. | `ADMIN`, `CONTADOR` | `TaxCalculation`, `Document` |
| `/carteiras` | Gestão de agrupamento multitenant (Contadores $\leftrightarrow$ Clientes). | `ADMIN` (Gestor) | `Portfolio`, `User`, `Client` |
| `/usuarios` | Módulo de administração de usuários, status e senhas. | `ADMIN` | `User` |
| `/permissoes` | Matriz de acessos e cargos do sistema. | `ADMIN` | `Role`, `Permission` |

---

## ⚙️ Arquitetura de API (Backend - `src/app/api`)

### 1. Automação SEFAZ e Onboarding
| Rota | Descrição | Acesso | Tabelas Relacionadas |
|------|-----------|--------|----------------------|
| `/api/onboarding/step1` | Gravação dos dados iniciais (CNPJ, Razão, Regime). | `ADMIN`, `CONTADOR` | `Client`, `ClientConfiguration` |
| `/api/onboarding/step2` | Recepção segura e criptografia AES-256 do arquivo `.pfx` em RAM. | `ADMIN`, `CONTADOR` | `DigitalCertificate` |
| `/api/sefaz/sync` | **Delta Sync:** Busca XMLs pendentes diretamente do WebService e injeta no banco. | `ADMIN`, `CONTADOR` | `Document`, `ClientConfiguration` |
| `/api/sefaz/status` | **Heartbeat:** Retorna `connected`, `warning` ou `error` testando a vigência do A1. | `ADMIN`, `CONTADOR` | `DigitalCertificate`, `ClientConfiguration` |

### 2. Motor de Auditoria Autônoma (CactosTaxEngine)
| Rota | Descrição | Acesso | Tabelas Relacionadas |
|------|-----------|--------|----------------------|
| `/api/tax-rules` | Gerenciamento de NCMs, MVAs e Legislação do ICMS-PE. | `ADMIN` | `TaxRule`, `TaxBenefit` |
| `/api/audit/process` | **Trigger de Auditoria:** Pega o lote recém-sincronizado e aplica regras hierárquicas fiscais. | `ADMIN`, `CONTADOR` | `Document`, `TaxRule`, `AuditLog` |
| `/api/audit/report` | Extrator do embasamento legal (teses/recuperação) para emissão de relatórios em PDF. | `ADMIN`, `CONTADOR` | `Document`, `Client` |
| `/api/audit-logs` | Rota para validação dos hashes SHA-256 das auditorias realizadas (Segurança imutável). | `ADMIN` | `AuditLog` |

### 3. Core do Sistema e Autenticação
| Rota | Descrição | Acesso | Tabelas Relacionadas |
|------|-----------|--------|----------------------|
| `/api/auth/*` | Autenticação NextAuth, MFA e controle de JWT. | Público | `User`, `Account`, `Session` |
| `/api/documents/[id]/signed-url` | Geração de token efêmero de 15min para acesso a anexos e XMLs originais. | `ADMIN`, `CONTADOR`, `CLIENTE` | N/A (Supabase Storage) |
| `/api/portfolios` | CRUD de carteiras para distribuição de clientes entre os operadores. | `ADMIN` | `Portfolio`, `User`, `Client` |

---
*Gerado por Antigravity / Cactos System AI - Mapeamento Atualizado (v11.0).*
