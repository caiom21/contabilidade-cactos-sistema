---
tipo: função
modulo: sefaz
tecnologia: Node.js, node-forge, undici
tags: [mTLS, SEFAZ, SOAP, Certificado_A1]
---
# [[SefazCaptureService]]

## Objetivo
Automatizar a captura mTLS de documentos fiscais eletrônicos (DF-e) diretamente do WebService SOAP da SEFAZ, garantindo a manipulação segura e sem vazamentos de certificados A1.

## Mecânica Técnica

- **Entradas:**
  - `clientId` (UUID): Identificador do cliente para resgatar credenciais.
  - Certificado A1 criptografado e senha associada (resgatados via Prisma).
- **Lógica/Matemática:**
  - Descriptografa o `payload` AES-256-GCM contendo o certificado `.pfx`.
  - Constrói o envelope SOAP via `SefazSoapBuilder` (consultando o WebService `NFeDistribuicaoDFe` usando a mecânica `distNSU`).
  - Um agente HTTPS isolado é configurado por tenant (evitando pool compartilhado de sockets).
  - Um loop assíncrono consome páginas de XMLs e salva o progresso iterativo no `NsuTrackerService`.
- **Segurança:**
  - Após a extração dos metadados e do buffer, o sistema dispara a instrução `buffer.fill(0)` (zeroização em RAM) e aciona um *Garbage Collector Hint* `global.gc()` para impedir vazamento do PFX em _memory dumps_.
- **Aplicações:**
  - Executado via cron job periodicamente (`sefaz-capture.job.ts`) ou acionado manualmente pela _Control Tower_ do contador.

## Relacionamentos
- **Regra:** [[MOC_7_0_Sefaz]]
- **Dependência Técnica:** [[CertificateService]]
- **Schema:** [[Prisma_ClientConfiguration]]
