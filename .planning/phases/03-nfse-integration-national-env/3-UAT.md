# 3-UAT: Fiscal Connections Verification

## Summary
Validation of mTLS connections to SEFAZ (NFe National Environment) and ADN (NFSe National Environment).

## Test 1: SEFAZ (NFe National Environment)
- **Script**: `scripts/trigger-sync.ts`
- **Target**: `https://www1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx` (SVRS)
- **Client**: `6833f346-a2b3-4c0f-9f8c-637fc7c55ada` (ALVES ATACADO DAS EMBALAGENS LTDA)
- **Result**: **SUCCESS (Technical)**
- **Response**: `cStat: 656` (Consumo Indevido)
- **Interpretation**: The mTLS handshake was successful, and the certificate was accepted. The `656` code indicates we are reaching the server correctly, but it's rate-limiting because no new documents are available.

## Test 2: ADN (NFSe National Environment)
- **Script**: `scripts/trigger-nfse-sync.ts`
- **Target**: `https://adn.nfse.gov.br/contribuintes/DFe/{NSU}`
- **Client**: `6833f346-a2b3-4c0f-9f8c-637fc7c55ada`
- **Result**: **SUCCESS**
- **Response**: `200 OK` (Mapped from 404 NENHUM_DOCUMENTO_LOCALIZADO)
- **Interpretation**: Technical connectivity is established. The API correctly responds to mTLS requests. 

---

## Technical Actions Taken
- **NFe**: Removed unnecessary `dotenv` dependency from the test script to align with the project environment.
- **NFSe**: 
  - Corrected the URL pattern to use NSU as a path parameter (`/DFe/{NSU}`) instead of a query parameter.
  - Implemented handling for HTTP 404 responses from ADN, which signify "No documents found" rather than a missing endpoint.
