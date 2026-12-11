# Projeto: Sistema de Contabilidade Cactos

Este documento resume as principais competências técnicas, arquiteturais e metodológicas aplicadas no desenvolvimento deste sistema de contabilidade de alta complexidade.

## 🚀 Tecnologias Core
- **Framework**: Next.js 15 (App Router) - Utilização avançada de Server Components e Server Actions.
- **Linguagem**: TypeScript (Strict Mode) - Garantia de tipagem forte em todo o fluxo de dados.
- **Persistência**: Prisma ORM + PostgreSQL (Supabase) - Modelagem de dados complexa com relacionamentos profundos.
- **Estilização**: Tailwind CSS + Shadcn/UI - Interface moderna, responsiva e com foco em acessibilidade.
- **Autenticação**: NextAuth.js v5 (Beta) - Gestão de sessões e segurança.

## 🏗️ Arquitetura e Engenharia de Software
- **Arquitetura Hexagonal (Ports & Adapters)**: Implementada para isolar a lógica de domínio fiscal (captura de NFe/NFSe) de detalhes de infraestrutura (integrações com SEFAZ via SOAP/REST).
- **Multi-tenancy com Isolamento de Dados**: Estrutura robusta que garante que os dados de cada cliente (Portfolio) sejam estritamente isolados através de filtros na camada de serviço e middleware.
- **Sistema de RBAC Granular (Matrix-based)**: Implementação de uma matriz de permissões customizada (Master, Admin, Gerente, Coordenador, Usuário Comum) que controla ações (`CREATE`, `READ`, `UPDATE`, `DELETE`, `AUDIT`) por recurso.
- **Processamento em Background**: Uso de `pg-boss` para gerenciar filas de tarefas pesadas (processamento fiscal) diretamente no banco de dados.
- **Comunicação Segura (mTLS)**: Integração com órgãos fiscais utilizando certificados digitais A1 e autenticação mTLS via Axios/Undici.

## 🧪 Metodologias de Testes e Qualidade
- **Test-Driven Development (TDD)**: Aplicado em módulos críticos para garantir que as regras de negócio sejam validadas antes da implementação.
- **Testes Unitários e de Integração**: Utilização de `Jest` e `React Testing Library` para garantir a integridade dos componentes e serviços.
- **Testes End-to-End (E2E)**: Implementação de fluxos críticos com `Playwright` para validar a jornada do usuário.
- **Clean Code & SOLID**: Foco constante em código legível, manutenível e extensível, com separação clara de responsabilidades.
- **Auditoria de IA (GSD Framework)**: Utilização de agentes de IA especializados para revisão de código em busca de vulnerabilidades e bugs de lógica.

## 🛠️ Habilidades Demonstradas
- Desenvolvimento Full-Stack de ponta a ponta.
- Gestão de ciclo de vida de software complexo (Demand Lifecycle).
- Integração de sistemas fiscais brasileiros.
- Design de APIs robustas e seguras.
- Otimização de performance em grandes volumes de dados fiscais.
