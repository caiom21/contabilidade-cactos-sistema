---
id: A1MetadataExtractor
type: atom
version: 1.1
status: implemented
tags: [security, certificate, onboarding]
---

# A1 Metadata Extractor

Mecânica de extração de identidade corporativa diretamente de certificados digitais X.509 (PFX) em tempo de execução.

## Contexto
Para habilitar o "One-Click Onboarding", o sistema deve ser capaz de ler um arquivo `.pfx` em memória, validar a senha e extrair o CNPJ e a Razão Social do titular sem persistir o arquivo em disco.

## Especificação Técnica

### Extração via Common Name (CN)
A extração utiliza a biblioteca `node-forge` para fazer o parsing do ASN.1 do certificado. No padrão ICP-Brasil, o campo `Common Name` (CN) do `Subject` geralmente segue o formato:
`NOME OU RAZAO SOCIAL:CNPJ`

```typescript
const commonName = subject.getField('CN').value;
const [razaoSocial, cnpj] = commonName.split(':');
```

### Segurança (Zero-Disk)
1. O arquivo é recebido como `Multipart/FormData`.
2. O buffer é processado estritamente em RAM.
3. Após a extração (ou em caso de erro), o buffer é zerado via `buffer.fill(0)`.

## Interfaces de Saída
```json
{
  "cnpj": "00000000000000",
  "razaoSocial": "EMPRESA EXEMPLO LTDA",
  "expiryDate": "2025-05-04T00:00:00Z",
  "commonName": "EMPRESA EXEMPLO LTDA:00000000000000"
}
```

## Relacionamentos
- **Implementado por**: [[CertificateValidatorService]]
- **Consumido por**: [[OnboardingWizard]]
- **Fluxo**: [[v11_1_One_Click_Onboarding]]
