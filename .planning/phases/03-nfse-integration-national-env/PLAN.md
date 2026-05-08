# Phase 3 Plan: NFS-e Integration & National Environment Support

## Objective
Implementar o suporte completo à NFS-e utilizando o Ambiente Dados Nacional (ADN), com mTLS via Certificado A1 e validação de retenções federais.

## Requirements
- [x] Suporte a `tpNF` (0=Entrada, 1=Saída) em todos os fluxos.
- [ ] Implementar Captura de NFSe Nacional (`adn.nfse.gov.br`).
- [ ] Implementar Assinatura Digital de XML para eventos.
- [ ] Implementar decompressão Gzip para retornos do ADN.
- [ ] Expandir Tax Engine para Retenções Federais (ISS, PIS, COFINS, etc.).
- [ ] Garantir precisão BigInt em todos os novos cálculos.

## Tasks
- [ ] **Infraestrutura**:
    - [ ] Criar utilitário `xml-signer.ts` para assinatura digital.
    - [ ] Atualizar `NfseCaptureService` com decompressão Gzip.
    - [ ] Adicionar tratamento de status `cStat` (National Standard).
- [ ] **Motor Fiscal**:
    - [ ] Criar `IssTaxEngine.ts` para ISS e Retenções Federais.
    - [ ] Integrar `IssTaxEngine` no `CactosTaxEngine`.
- [ ] **API & UI**:
    - [ ] Criar rota de API para captura de NFS-e.
    - [ ] Adicionar botão de sincronização no `DocumentsHeader`.

## Verification
- Testes unitários para assinatura e parsers.
- Testes de integração para o serviço de captura com mocks SOAP.
- Validação de cálculos de retenção via `IssTaxEngine`.
