# 📑 Inventário Técnico de Infraestrutura (Cláusula 5.5 (iv) + Anexo I A.3.4)

Este documento constitui o **Inventário Técnico de Infraestrutura** do Sistema **Cactos Contabilidade**, em conformidade estrita com as exigências de governança de segurança, isolamento multitenant, resiliência operacional e conformidade com a LGPD/ICP-Brasil. Seu objetivo é prover uma visão clara e acionável de todos os componentes de rede, hospedagem, persistência, criptografia e esteiras de automação de entrega que sustentam o ambiente de produção.

---

## 1. 🏗️ Hospedagem & Servidor de Aplicação (Netlify)

O frontend e os handlers de API Serverless do sistema Cactos Contabilidade são implantados sob uma arquitetura Jamstack e SSR moderna na plataforma global de borda da **Netlify**.

- **Plano de Hospedagem:** Netlify Pro ou Enterprise (garantindo SLAs de disponibilidade elevados e tempos estendidos para execução de funções).
- **Domínio Principal:** Gerenciado com DNS apontando para CDN e balanceadores de carga integrados da Netlify.
- **Configurações de Build (`netlify.toml`):**
  - **Comando de Build:** `npm run prisma:generate && npm run build` (garante que os bindings do cliente Prisma sejam gerados dinamicamente antes da compilação Next.js).
  - **Diretório de Distribuição:** `.next`
  - **Versão do Node.js:** `22` (Runtime ativo para máxima performance de processamento).
  - **Configurações Serverless:** `NEXT_USE_NETLIFY_EDGE = "false"` (utiliza Serverless tradicional baseado em Node.js completo para suportar dependências TCP necessárias para comunicação pg-boss com PostgreSQL e conexões mTLS SEFAZ).
- **Plugins Ativos:** `@netlify/plugin-nextjs` para otimização e roteamento nativo do Next.js 15 App Router.

---

## 2. 🗄️ Banco de Dados & Armazenamento (Supabase)

Toda a camada relacional multitenant e o armazenamento frio de documentos fiscais XML e DANFE PDF são suportados pelo ecossistema **Supabase**.

### A. Banco de Dados Relacional (PostgreSQL)
- **Instância de Produção:** PostgreSQL v15+ hospedado na infraestrutura escalável do Supabase.
- **Região Geográfica:** AWS `sa-east-1` (São Paulo) para menor latência, ou AWS `us-east-1` (N. Virginia), garantindo backup diário redundante.
- **PgBouncer & Pooling:** Como o Supabase faz uso do PgBouncer para escalabilidade de conexões concorrentes em ambientes serverless, o sistema faz uso de **Advisory Locks desabilitados** e polla tarefas assíncronas em modo puramente desconectado via pooling.
- **Motor de Filas (`pg-boss`):** Utiliza a biblioteca `pg-boss` para enfileiramento resiliente de tarefas assíncronas (como relatórios complexos em lote e capturas de lote da SEFAZ). Funciona perfeitamente com pooling sem exigir instâncias Redis externas.

### B. Armazenamento Frio de Arquivos (Supabase Storage)
- **Bucket Privado:** `documents` (armazenamento de XMLs de NF-e, NFSe e PDFs de DANFE).
- **Regra Estrita de Segurança:** Todo acesso aos arquivos do storage deve obrigatoriamente ocorrer via **Presigned URLs** com tempo de vida (TTL) de expiração estrito de **900 segundos (15 minutos)** para evitar vazamento ou persistência pública de links de terceiros.
- **Isolamento Multitenant:** Estrutura física de pastas particionada por ID do cliente (`xmls/{clientId}/{accessKey}.xml`).

---

## 3. 🔌 Serviços Externos & Integrações Fiscais

A inteligência de classificação tributária e os barramentos de captura de documentos fiscais dependem de integrações robustas ponto-a-ponto.

| Serviço Externo | Finalidade | Tipo de Autenticação / Protocolo | Endpoints / Ambientes |
| :--- | :--- | :--- | :--- |
| **SEFAZ Nacional** | Captura automática de Notas Fiscais eletrônicas (NF-e) de produto e eventos de terceiros. | mTLS com Certificado Digital A1 (ICP-Brasil) / WebServices SOAP (distDFeInt). | Homologação (Ambiente `2`) e Produção (Ambiente `1`). |
| **ADN NFSe (Nacional)** | Captura de Notas Fiscais de Serviço eletrônicas (NFS-e) de serviços. | mTLS com Certificado Digital A1 / REST HTTP JSON com compressão Gzip. | Barramento de dados do Ambiente de Dados Nacional (ADN). |
| **Systax TaaS** | Motor de classificação tributária dinâmica externa para apuração precisa e conciliação fiscal. | HTTP REST com chaves simétricas (`SYSTAX_APP_KEY` / `SYSTAX_ACCOUNT_KEY`). | `https.api.systax.com.br/v2` |
| **ReceitaWS** | Lookup cadastral de dados corporativos a partir de consultas automáticas de CNPJ. | API REST Token-based (`RECEITAWS_TOKEN`). | `https://www.receitaws.com.br/v1` |

---

## 4. 🗂️ Repositório & Estratégia de Branching

- **Provedor:** GitHub.
- **Repositório Principal:** `caiom21/contabilidade-cactos-sistema`
- **Estratégia de Branching (GitFlow Simplificado):**
  - `main`: Branch de Produção. Contém releases estáveis prontas para uso final.
  - `develop`: Branch de Integração e Testes Staging. Todos os pull requests de novas funcionalidades convergem aqui.
  - Branches de Feature/Hotfix: Nomeadas seguindo convenções semânticas da equipe (ex: `feature/sefaz-daily-collector`).
- **Commits Convencionais:** Commit lint estrito (Angular format) exigido via Husky ganchos locais antes de pushes.

---

## 5. 🚀 Pipelines de CI/CD (GitHub Actions)

O repositório está integrado a dois workflows automatizados de validação de qualidade e segurança a cada Pull Request ou Push nas branches protegidas.

### A. CI - Continuous Integration (`ci.yml`)
Disparado a cada Pull Request para `main`/`develop` ou push direto em `develop`.

1. **🔍 Lint & Format:** Valida se a formatação está em conformidade estrita com o Prettier e se há violações de regras ESLint do projeto.
2. **📝 TypeScript Check (`typecheck`):** Executa o compilador TypeScript em modo de checagem estrito (`npx tsc --noEmit`) para garantir integridade estrutural e prevenir imports inválidos.
3. **🧪 Unit Tests (`test`):** Roda a suíte completa de testes unitários Jest em modo CI com geração de relatórios de cobertura de código.
4. **🏗️ Build Check (`build`):** Garante que o build de produção Next.js compila perfeitamente sem problemas de dependências, injetando as variáveis de simulação necessárias.

### B. 🔒 Security Scan (`security.yml`)
Garante testes de segurança contínuos e análise de dependências antes da promoção para produção.

1. **Semgrep SAST:** Varredura estática de vulnerabilidades e boas práticas no código fonte TypeScript, React e Next.js.
2. **Dependency Review:** Analisa se dependências adicionadas trazem vulnerabilidades conhecidas ou licenças incompatíveis com o projeto (falha o pipeline para severidade Moderada ou superior).
3. **OWASP ZAP Scan:** Roda varreduras dinâmicas contra o ambiente de staging (`https://cactos-staging.vercel.app`) buscando brechas de rede ou vulnerabilidades expostas do top-10 da OWASP.

---

## 6. 🗝️ Variáveis de Ambiente (Config Ledger)

Tabela completa das configurações requeridas pelo runtime de produção da aplicação Cactos Contabilidade.

> [!WARNING]
> Nunca comite ou compartilhe os valores reais associados a estas chaves. Os valores são injetados em produção diretamente pelo painel de controle da Netlify ou pelas secrets do GitHub Actions.

| Variável de Ambiente | Descrição / Propósito | Requerido em Produção |
| :--- | :--- | :--- |
| `DATABASE_URL` | URL de conexão TCP direta com o banco de dados PostgreSQL do Supabase (com pool configurado). | Sim |
| `NEXT_PUBLIC_SUPABASE_URL` | URL pública da API Rest do Supabase do projeto. | Sim |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública anônima JWT para chamadas client-side. | Sim |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`| Chave publicável moderna do Supabase (independente e rotacionável). | Sim |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave JWT com permissões de administrador (bypass RLS) para uso exclusivo server-side. | Sim |
| `AUTH_SECRET` | Chave criptográfica aleatória usada pelo NextAuth.js para assinar e criptografar cookies de sessão. | Sim |
| `AUTH_TRUST_HOST` | Configuração exigida pelo NextAuth v5 para confiar nos headers de proxy em produção. | Sim |
| `RECEITAWS_TOKEN` | Token de acesso para a API do ReceitaWS de consulta de CNPJ. | Sim |
| `INTERNAL_SECRET` | Token de segurança interna para comunicação entre micro-serviços ou webhooks. | Sim |
| `BROWSERLESS_TOKEN` | Token de acesso do Browserless.io (serviço Puppeteer na nuvem, legado). | Opcional |
| `SYSTAX_BASE_URL` | URL base do barramento da Systax TaaS (produção ou homologação). | Sim |
| `SYSTAX_APP_KEY` | Token de identificação de aplicativo fornecido pela Systax. | Sim |
| `SYSTAX_ACCOUNT_KEY` | Token de identificação de conta corporativa da Systax. | Sim |
| `CERTIFICATE_MASTER_KEY` | Chave simétrica primária (mínimo 32 caracteres) usada para descriptografar certificados PFX em memória. | Sim |
| `SEFAZ_AMBIENTE` | Identificador do ambiente SEFAZ: `1` (Produção), `2` (Homologação). | Sim |
| `SEFAZ_CAPTURE_CRON` | Agendador das tarefas de checagem e drenagem automática da SEFAZ (legado). | Opcional |
| `CERTIFICATE_EXPIRY_CRON` | Expressão cron de verificação de expiração de certificados digitais cadastrados. | Sim |
| `CERTIFICATE_EXPIRY_ALERT_DAYS` | Lista separada por vírgulas de dias de aviso prévio de expiração (Ex: `30,15,7`). | Sim |
| `FISCAL_DISPATCHER_ENABLED` | Flag booleana (`true`/`false`) para habilitar filas assíncronas do despachante `pg-boss`. | Sim |
| `WORKER_SECRET` | Chave secreta de autenticação passada via header `x-worker-secret` nos drenos da fila de background. | Sim |
| `CRON_SECRET` | Chave de segurança passada via header `x-cron-secret` para autorizar chamadas de jobs diários cron. | Sim |

---

## 7. 🔒 Tratamento de Certificado Digital A1 (Conformidade ICP-Brasil e LGPD)

Para máxima segurança e em conformidade estrita com o **Anexo I A.3.4**, o sistema implementa uma camada criptográfica rígida de ponta a ponta sobre os arquivos binários dos certificados digitais de nossos clientes:

> [!IMPORTANT]
> **Zero Persistência em Disco:** O arquivo PFX e a senha do certificado A1 **nunca** são salvos em arquivos temporários locais, nem em logs de depuração do sistema, mantendo total proteção contra roubo de identidades corporativas.

```mermaid
graph TD
    A["Upload do Certificado A1 (.pfx)"] --> B["Criptografia AES-256-GCM via CERTIFICATE_MASTER_KEY"]
    B --> C["Gravação no Banco de Dados (Supabase PostgreSQL)"]
    C --> D["Job Cron Dispara Captura Diária (00:00 UTC)"]
    D --> E["Recuperação do registro criptografado do Banco"]
    E --> F["Descriptografia simétrica pura em Memória (Buffer)"]
    F --> G["Criação de https.Agent com mTLS temporário"]
    G --> H["Request SOAP/REST com a SEFAZ"]
    H --> I["Destruição instantânea do Buffer de memória"]
```

1. **Criptografia Simétrica no Banco:** Quando o usuário cadastra seu certificado, o arquivo binário `.pfx` e sua respectiva senha de descriptografia sofrem cifragem simétrica avançada **AES-256-GCM** com inicializações únicas de IV (Vetor de Inicialização) e tags de autenticação geradas no momento.
2. **Separação de Chaves:** O segredo primário de cifragem (`CERTIFICATE_MASTER_KEY` de 32 bytes) reside exclusivamente nas variáveis de ambiente seguras da Netlify, mantendo o banco de dados do Supabase protegido em caso de dumps não autorizados.
3. **Descriptografia e Consumo Volátil:** O processamento em background (efetuado pelo `SefazCollectorWorker` ou rotas de dreno) recupera os registros e os descriptografa diretamente em buffers de memória volátil na função `CollectorSyncService.ts`. O certificado é associado como um agente de conexões seguras mTLS (`https.Agent`) para a transação fiscal específica e imediatamente descartado pela coleta de lixo (garbage collection) do NodeJS após a resposta.
