**CONTABILIDADE CACTOS**

Sistema de Gestão Documental

**SOFTWARE DESIGN DOCUMENT**

| v10.0 — Automação DF-e & Segurança de Dados · Certificado A1 · Auditoria em Lote |
| :---: |

| Versão | 10.0 — Automação de Captura SEFAZ + Interface de Auditoria Profissional |
| :---- | :---- |
| **Consolida** | SDD v2.0 → v9.0 (stack completa) |
| **Depende de** | v6.0 (`parseNFeXML`) · v7.0 (`applyTaxEngine`) · v9.0 (`SystaxIntegrationService`) |
| **Status** | Implementado |
| **Responsável** | Caio Miranda de Vasconcelos |
| **Data** | 2026 |
| **Base Legal** | NT 2020.001 (Manifestação do Destinatário) · IN RFB 2.119/2022 · ICP-Brasil |

*"O contador não deve caçar o erro — o sistema deve entregar o erro ao contador."*

---

# **1. Visão Geral & Escopo da v10.0**

## **1.1 Objetivo**

A SDD v10.0 especifica a **camada de automação completa do DF-e (Documentos Fiscais Eletrônicos)** no Sistema Cactos. Esta versão fecha o ciclo operacional iniciado no upload manual (v4.0) e evoluído pelo parsing (v6.0), cálculo (v7.0/v9.0) e auditoria (v8.0), substituindo a intervenção humana no processo de **captura de notas fiscais** por um sistema de escuta ativa no SEFAZ via Certificado Digital A1.

Dois grandes blocos compõem esta versão:

1. **Backend — `SefazCaptureService`:** usa o certificado A1 (`.pfx` criptografado com AES-256) para se autenticar no WebService do SEFAZ, listar NF-es emitidas contra o CNPJ do cliente, baixar os XMLs e disparar automaticamente o pipeline `parseNFeXML → Systax → Auditoria`.

2. **Frontend — `AuditDashboard`:** interface de gestão por exceção com tabela de seleção múltipla, Floating Action Bar, badges de status coloridos, comparativo de valores e drawer de detalhamento por nota.

## **1.2 Novas Entidades da v10.0**

| Entidade / Objeto | Tipo | Finalidade |
| :---- | :---- | :---- |
| `DigitalCertificate` | Prisma Model | Armazena o certificado A1 criptografado (AES-256) por `clientId` |
| `CertificateService` | Service Class | Criptografia/descriptografia AES-256 do arquivo `.pfx` e da senha |
| `SefazCaptureService` | Service Class | Manifestação do Destinatário + download de XMLs via WebService SEFAZ |
| `BatchAuditService` | Service Class | Processa array de `documentId`s, calcula Δ e atualiza `auditStatus` |
| `capture_jobs` | Nova Tabela | Fila de captura automática (cron-driven), com retry e log de erros |
| `certificate_events` | Nova Tabela | Log auditável de uso do certificado (quem acessou, quando, resultado) |
| `AuditDashboard` | React Component | Tabela principal de auditoria em lote com seleção múltipla |
| `FloatingActionBar` | React Component | Barra flutuante de ações em massa |
| `AuditDrawer` | React Component | Painel lateral com detalhamento completo de impostos por nota |
| `isReviewed` | Nova Coluna | Flag de revisão humana concluída em `documents` |
| `reviewedAt` | Nova Coluna | Timestamp da revisão em `documents` |
| `reviewedByUserId` | Nova Coluna | FK do usuário revisor em `documents` |
| `sourceType` | Nova Coluna | Origem do documento: `MANUAL_UPLOAD` ou `SEFAZ_CAPTURE` |

## **1.3 Compatibilidade**

- Zero breaking changes em v2.0–v9.0.
- `parseNFeXML()` (v6.0) e `SystaxIntegrationService` (v9.0) são chamados como dependências internas pelo `SefazCaptureService`.
- `auditStatus` já existia desde v8.0; esta versão acrescenta `conform` e `divergent`.

---

# **2. Segurança — Certificado Digital A1**

## **2.1 Modelo de Criptografia AES-256-GCM**

```typescript
// src/certificates/certificate.service.ts
import crypto from 'crypto';

const ALGORITHM  = 'aes-256-gcm';
const IV_LENGTH  = 16;
const TAG_LENGTH = 16;

function deriveMasterKey(): Buffer {
  const raw = process.env.CERTIFICATE_MASTER_KEY;
  if (!raw || raw.length < 32) throw new Error('[CertificateService] CERTIFICATE_MASTER_KEY inválida.');
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptPayload(plaintext: Buffer | string): string {
  const key = deriveMasterKey();
  const iv  = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  const input  = Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(plaintext, 'utf8');
  const encrypted = Buffer.concat([cipher.update(input), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

export function decryptPayload(encoded: string): Buffer {
  const key = deriveMasterKey();
  const combined = Buffer.from(encoded, 'base64');
  const iv       = combined.subarray(0, IV_LENGTH);
  const authTag  = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const cipher   = combined.subarray(IV_LENGTH + TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(cipher), decipher.final()]);
}
```

## **2.2 Regras de Armazenamento**

| Regra | Descrição |
| :---- | :---- |
| Nunca em código-fonte | `CERTIFICATE_MASTER_KEY` somente via `process.env` |
| Geração | `openssl rand -base64 48` |
| Rotação | Semestral |
| Zeroização | `pfxBuffer.fill(0)` imediatamente após uso |
| Logs | Nunca serializar a chave em nenhum logger |

---

# **3. Backend**

## **3.1 SefazCaptureService**

Captura NF-es via SOAP com mTLS (certificado A1 descriptografado em memória). Pipeline: `Download XML → parseNFeXML → Systax → runSystaxAudit → persist`.

## **3.2 BatchAuditService**

Auditoria em lote: `Δ = |calculatedIcms - icmsXml|`, em BigInt. Δ > R$100 → `auditStatus='divergent'`. Também gerencia `markAsReviewed()` com `userId` e `reviewedAt`.

## **3.3 API Routes**

| Método | Rota | Descrição |
| :---- | :---- | :---- |
| `POST` | `/api/audit/batch` | Audita array de `documentIds` |
| `PATCH` | `/api/audit/batch/review` | Marca como revisado com `userId` |
| `GET` | `/api/audit/documents` | Lista documentos para o dashboard |

---

# **4. Frontend — AuditDashboard**

Componente React em `/auditoria`. Features:
- Tabs: Todas / Pendentes / Conformes / Divergentes
- Seleção múltipla com checkbox + FloatingActionBar contextual
- `DivergenceCell` com alerta visual para Δ > R$100
- `AuditDrawer` com comparativo ICMS NF × Systax × Δ e botão "Gerar Contestação"
- React Query com `refetchInterval: 30s`
- `fmtBRL()` usa BigInt puro — zero ponto flutuante

---

# **5. Schema Prisma — v10.0**

Novos models: `DigitalCertificate`, `CertificateEvent`, `CaptureJob`.
Colunas adicionadas em `Document`: `is_reviewed`, `reviewed_at`, `reviewed_by_user_id`, `audited_at`, `source_type`.

---

# **6. Variáveis de Ambiente**

```bash
CERTIFICATE_MASTER_KEY=your_very_long_random_master_key_here_min_32_chars
SEFAZ_AMBIENTE=1
SEFAZ_CAPTURE_CRON="0 */4 * * *"
CERTIFICATE_EXPIRY_CRON="0 8 * * *"
CERTIFICATE_EXPIRY_ALERT_DAYS="30,15,7"
```

---

# **7. Fluxo de Captura Automática**

```
[Cron 4h] → SefazCaptureService.captureForClient()
  → decryptPayload() [AES-256-GCM, em memória]
  → https.Agent com mTLS
  → SOAP DistribuiçãoDFe → lista de chaves
  → Para cada chave:
      → guard anti-duplicidade (nfeAccessKey)
      → download XML
      → parseNFeXML() [v6.0]
      → SystaxIntegrationService.consultar() [v9.0]
      → runSystaxAudit() → auditStatus
      → persist em documents
  → pfxBuffer.fill(0)  ← zeroização
[AuditDashboard] → React Query 30s → contador vê divergentes em destaque
[FloatingActionBar] → Auditar em Lote / Marcar Revisado
[AuditDrawer] → ICMS NF × Systax × Δ → Gerar Contestação
```

---

| SDD v10.0 — Automação DF-e & Segurança de Dados · Certificado A1 · Auditoria em Lote · Contabilidade Cactos |
| :---: |

---

# **8. Notas de Implementação (As-Built — Abril/2026)**

> [!NOTE]
> **Estado Real do Código após Implementação**
> Esta seção documenta as decisões e ajustes realizados durante a codificação, que diferem do plano original ou detalham comportamentos específicos do sistema em produção.

## **8.1 Arquivos Criados**

| Arquivo | Descrição |
| :---- | :---- |
| `src/certificates/certificate.service.ts` | AES-256-GCM com IV aleatório por chamada. `encryptPayload()` aceita `Buffer` (`.pfx`) ou `string` (senha). `decryptPayload()` verifica o GCM auth tag antes de retornar — tamper-evident. |
| `src/certificates/certificate-events.ts` | Logger não-bloqueante (`try/catch` interno) — falha no log nunca interrompe o fluxo principal. |
| `src/sefaz/SefazCaptureService.ts` | SOAP com `https.Agent` mTLS. Zeroização de `pfxBuffer.fill(0)` garantida em bloco `finally`. Pipeline de parse/Systax fica pendente para execução via fila (`capture_jobs`) — a rota de captura persiste o `Document` com `sourceType: 'SEFAZ_CAPTURE'` e `auditStatus: 'pending'` para processamento posterior seguro. |
| `src/audit/BatchAuditService.ts` | BigInt puro em todo o fluxo. `runBatchAudit()` busca `calculatedIcms` (já em BigInt no DB) e `icms_origem_centavos` do `extraMetadata`. `markAsReviewed()` usa `updateMany` com array de IDs para eficiência. |
| `src/app/api/audit/batch/route.ts` | `POST` com `withAuth('UPDATE', 'DOCUMENT')`. |
| `src/app/api/audit/batch/review/route.ts` | `PATCH` com `withAuth('UPDATE', 'DOCUMENT')`. |
| `src/app/api/audit/documents/route.ts` | `GET` com `withAuth('READ', 'DOCUMENT')`. BigInt serializado como `string` no JSON para evitar perda de precisão — `AuditDashboard` converte de volta com `BigInt()`. |
| `src/components/audit/AuditDashboard.tsx` | Componente completo em `'use client'`. Inclui `StatusBadge`, `DivergenceCell`, `ReviewedChip`, `AuditDrawer`, `FloatingActionBar` e `DataField` como subcomponentes internos. `fmtBRL()` usa operações BigInt puras (`/100n` e `%100n`). |
| `src/app/(auth)/auditoria/page.tsx` | Rota `/auditoria` com metadata SEO. |

## **8.2 Alterações no Schema (prisma db push ✅)**

| Alteração | Tipo | Motivo |
| :---- | :---- | :---- |
| `DigitalCertificate` | Novo model | Armazena `.pfx` e senha criptografados por `clientId` |
| `CertificateEvent` | Novo model | Log auditável de todo acesso ao certificado |
| `CaptureJob` | Novo model | Fila de capturas SEFAZ com retry e status |
| `Document.is_reviewed` | Nova coluna `Boolean DEFAULT false` | Flag de conclusão de revisão humana |
| `Document.reviewed_at` | Nova coluna `Timestamptz` nullable | Timestamp da revisão |
| `Document.reviewed_by_user_id` | Nova coluna FK nullable → `users` | Rastreabilidade do revisor |
| `Document.audited_at` | Nova coluna `Timestamptz` nullable | Quando ocorreu a auditoria automática |
| `Document.source_type` | Nova coluna `VarChar(30) DEFAULT 'MANUAL_UPLOAD'` | Distingue uploads manuais de capturas SEFAZ |
| `User.reviewedDocuments` | Nova relação reversa | Relação `@relation("DocumentReviewer")` |
| `Client.digitalCertificate` | Nova relação 1:1 | Relação com `DigitalCertificate` |

## **8.3 Sidebar — Acesso ao Dashboard**

O link `/auditoria` já existia na `Sidebar.tsx` mas estava restrito apenas a `ADMIN`. Foi atualizado para `["ADMIN", "ACCOUNTANT"]` — contadores agora enxergam o menu Auditoria diretamente na barra lateral.

## **8.4 Decisões de Segurança**

- **Zeroização garantida:** o buffer do certificado PFX é zerado com `pfxBuffer.fill(0)` dentro de um bloco `finally`, garantindo que mesmo em exceções o segredo não permaneça na heap do Node.js.
- **JSON seguro para BigInt:** a API serializa BigInt como `string` (ex: `"103450"`); o frontend converte com `BigInt(str)` antes de qualquer operação aritmética. Isso evita overflow de `Number` em valores acima de 2^53.
- **Auth tag GCM:** `decryptPayload()` usa `decipher.setAuthTag()` — qualquer dado adulterado no banco lança exceção antes de retornar os dados, protegendo contra ataques de modificação de cifrotexto.

## **8.5 Próximos Passos**

| Prioridade | Tarefa |
| :---- | :---- |
| 🔴 Alta | Configurar `CERTIFICATE_MASTER_KEY` no `.env` local (`openssl rand -base64 48`) |
| 🔴 Alta | Implementar job queue (Bullmq/Upstash QStash) para processar `capture_jobs` com parseNFeXML + Systax em background |
| 🟡 Média | Implementar `runExpiryMonitor()` com envio de notificação (e-mail/Slack) quando certificado vence em 30/15/7 dias |
| 🟡 Média | Tela de upload de certificado A1 no painel do cliente (`/clientes/[id]/certificado`) |
| 🟢 Baixa | Testes unitários de `encryptPayload()` / `decryptPayload()` verificando idempotência e IVs distintos |

---

| SDD v10.0 — Automação DF-e & Segurança de Dados · Certificado A1 · Auditoria em Lote · Contabilidade Cactos |
| :---: |

