# Phase Plan: 3.2 — NFSe ADN REST Refactoring & Resiliency

## Objective
Refatorar a captura de NFS-e para o padrão REST da ADN, otimizar a gestão de conexões mTLS e implementar a auditoria de retenções federais.

## User Review Required
> [!IMPORTANT]
> A captura de NFSe deixará de usar envelopes SOAP e passará a usar JSON/REST. Isso é uma mudança estrutural no motor de captura que não afeta a NFe (que permanece SOAP).

## Proposed Changes

### Capture Infrastructure
#### [MODIFY] [NfseCaptureService.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/nfse/NfseCaptureService.ts)
- Remover lógica de SOAP (NfseSoapBuilder).
- Implementar `callNationalRestApi` usando `fetch` ou `dispatcher.request` com métodos GET e parâmetros de NSU.
- Adicionar tratamento de resposta JSON e descompressão Gzip do campo `docZip`.

#### [MODIFY] [BaseCaptureEngine.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/lib/capture/BaseCaptureEngine.ts)
- Implementar cache de dispatchers por `clientId`.
- Adicionar método `closeAllDispatchers()` para limpeza após o ciclo de sincronização.

### Tax Engine
#### [NEW] [IssTaxEngine.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/tax-engine/iss-tax-engine.ts)
- Implementar cálculo de retenções federais (PIS/COFINS/CSLL/IR/INSS).
- Adicionar lógica de verificação de retenções no XML vs. regras de regime tributário.

#### [MODIFY] [CactosTaxEngine.ts](file:///home/caio-miranda/.gemini/antigravity/scratch/contabilidade-cactos-sistema/src/tax-engine/cactos-tax-engine.ts)
- Integrar `IssTaxEngine` para documentos com `fiscalType === 'NFSE'`.

## Verification Plan

### Automated Tests
- `npm run test src/nfse/__tests__/NfseCaptureService.test.ts` (Mockando a API REST da ADN).
- `npm run test src/tax-engine/__tests__/iss-tax-engine.test.ts` (Validando cálculos de retenção).

### Manual Verification
- Executar `scripts/trigger-nfse-sync.ts` contra o ambiente de homologação da ADN.
- Verificar a criação de documentos no banco de dados com os campos de retenção preenchidos.
