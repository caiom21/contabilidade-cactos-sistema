# Technical Case Study: Contabilidade Renova v11.0 🌵

## 📌 Visão Geral
O **Contabilidade Renova** é uma plataforma SaaS (Software as a Service) de alta performance projetada para automatizar a captura, gestão e auditoria de documentos fiscais eletrônicos (NF-e e NFS-e). O sistema resolve o problema crítico de conformidade fiscal e recuperação de tributos, integrando-se diretamente com os ambientes governamentais (SEFAZ e Ambiente Nacional NFS-e).

---

## 🛠️ Stack Tecnológica
- **Frontend & Backend:** Next.js 15 (App Router) - Arquitetura de Server Components para performance e SEO.
- **Linguagem:** TypeScript (Tipagem estrita em toda a aplicação).
- **Banco de Dados:** PostgreSQL hospedado no Supabase.
- **ORM:** Prisma (Gerenciamento de esquemas e migrações).
- **Estilização:** Tailwind CSS + Shadcn/UI (Design System premium e responsivo).
- **Autenticação:** Next-Auth v5 com integração Supabase Auth.
- **Segurança & Realtime:** Supabase RLS (Row Level Security) e Realtime para notificações dinâmicas.
- **Infraestrutura:** Deploy Serverless na Netlify com suporte a Edge Functions.

---

## 🏗️ Arquitetura do Sistema

### 1. Isolamento Multitenant (Portfolio/Sector)
O sistema utiliza uma arquitetura de multi-tenancy hierárquica. Os dados são isolados por **Portfólios** e **Setores**, garantindo que escritórios de contabilidade gerenciem centenas de clientes sem risco de vazamento de dados, reforçado por políticas de RLS no banco de dados.

### 2. Motor de Captura Híbrido (BaseCaptureEngine)
Uma camada de abstração resiliente desenvolvida para lidar com as complexidades das integrações governamentais:
- **mTLS Nativo:** Implementação manual de autenticação mTLS usando Certificados A1 (.pfx).
- **SOAP & REST:** Orquestração de chamadas SOAP (SEFAZ) e REST (ADN Nacional) em um único motor.
- **Memory Management:** Zero-filling de buffers de certificados em memória após o uso para máxima segurança.

### 3. Conexão Híbrida com Banco
Configuração otimizada para ambientes Serverless:
- **Transaction Pooler (Porta 6543):** Para conexões rápidas em runtime.
- **Direct Connection (Porta 5432):** Exclusiva para migrações Prisma e diagnósticos profundos.

---

## ⚙️ Mecânicas Principais

### Motor Fiscal Renova (classe interna `CactosTaxEngine`)
Implementação de cálculos complexos de impostos (PIS, COFINS, CSLL, IR, ISS) utilizando:
- **BigInt (Centavos):** Eliminação total de erros de ponto flutuante (float) em cálculos financeiros.
- **Basis Points (BPS):** Alíquotas representadas em pontos base para precisão milimétrica.
- **Auditoria Automática:** Comparação entre o XML da nota e o cálculo esperado, gerando alertas de "Oportunidade" ou "Divergência".

### Sistema de Sincronização Inteligente
- **Rastreamento de NSU:** O sistema mantém o estado do último NSU (Número Sequencial Único) capturado, permitindo sincronizações incrementais e evitando consumo indevido de APIs governamentais.
- **Logging de Eventos:** Cada tentativa de uso de certificado gera um log auditável (`CertificateEvent`) com metadados de sucesso ou mensagens de erro detalhadas do servidor.

---

## 🔒 Segurança e Proteção de Dados
1. **Criptografia AES-256-CBC:** Certificados digitais e senhas são criptografados em repouso com chaves mestras de ambiente.
2. **Presigned URLs:** Acesso a documentos no storage é restrito via URLs assinadas com TTL de 15 minutos.
3. **BcryptJS:** Hashing de senhas de alto custo computacional em ambiente puro JavaScript, garantindo compatibilidade Serverless.
4. **Sanitização Zod:** Toda entrada de dados é validada via schemas Zod antes de atingir a camada de serviço.

---

## 🚀 Diferenciais Técnicos
- **Diagnóstico em Tempo Real:** Rota `/api/diag` para monitoramento instantâneo da saúde das variáveis de ambiente e conexões externas.
- **UI Glassmorphic:** Interface focada em UX, com micro-animações e feedback visual dinâmico via toasts.
- **Compliance GSD:** Desenvolvimento seguindo a metodologia "Get Shit Done", com foco em entregas atômicas, estáveis e documentadas.

---
**Desenvolvido por Caio Miranda**
*Focado em escalabilidade, precisão e segurança fiscal.*
