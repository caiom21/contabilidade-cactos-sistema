---
id: v11_1_One_Click_Onboarding
type: flow
version: 1.1
status: implemented
tags: [onboarding, ux, automation]
---

# Fluxo: One-Click Onboarding (v11.1)

Este fluxo descreve a experiência de cadastramento de novos clientes priorizando o uso do Certificado Digital A1 para automação total de dados.

## Diagrama de Sequência (Lógico)

1. **Usuário**: Faz upload do `.pfx` e insere a senha no Passo 1 do Wizard.
2. **Frontend**: Envia para `/api/onboarding/extract`.
3. **Backend (A1MetadataExtractor)**:
   - Valida o certificado em RAM.
   - Extrai CNPJ e Razão Social.
   - Retorna metadados ao Frontend.
4. **Backend (ReceitaWS/Lookup)**: (Opcional) Frontend chama `/api/clients/lookup/[cnpj]` para buscar dados secundários (fantasia, endereço).
5. **Usuário**: Revisa os dados preenchidos e seleciona o Regime Tributário.
6. **Frontend**: Envia pacote consolidado (Certificado + Senha + Dados) para `/api/onboarding/complete`.
7. **Backend (OnboardingService)**:
   - Cria o `Client`.
   - Cria a `ClientConfiguration` (Step 4).
   - Encripta e armazena o `DigitalCertificate`.
   - Dispara log de auditoria.
8. **Usuário**: Ativa a captura automática (SEFAZ).

## Regras de Negócio
- **Validação de CNPJ**: O CNPJ extraído do certificado deve ser o identificador mestre do cliente.
- **Isolamento**: O `responsibleUserId` é gravado no cliente para garantir que apenas o contador que iniciou o onboarding tenha acesso inicial.
- **Segurança**: A senha do certificado é encriptada em repouso (AES-256-GCM).

## Componentes Envolvidos
- [[OnboardingWizard]] (UI)
- [[OnboardingService]] (Coordenação)
- [[A1MetadataExtractor]] (Parsing)
- [[CertificateValidatorService]] (Lógica)
