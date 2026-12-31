# SDD — Renova Contabilidade

## Documento de produto, apresentação e marketing

| Campo                  | Valor                                                                                                                      |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Versão deste documento | 1.0                                                                                                                        |
| Data da revisão        | 31/12/2026                                                                                                                 |
| Produto                | Renova Contabilidade                                                                                                       |
| Base da revisão        | Código e documentação do repositório, branch `staging`, commit `18e5067`                                                   |
| Público                | Produto, engenharia, implantação, vendas e marketing                                                                       |
| Situação comercial     | Material de apresentação baseado no produto atual; não representa certificação nem garantia de disponibilidade em produção |

> **Nota de precisão:** este SDD descreve capacidades encontradas no repositório. Integrações externas dependem de credenciais, certificados e disponibilidade dos provedores. O OCR de DANFE possui implementação de backend, mas ainda não está integrado ao fluxo da interface. A versão comercial do produto não deve ser anunciada até que a identificação de release seja harmonizada.

---

## 1. Resumo executivo

Renova é uma plataforma de apoio à operação contábil que reúne clientes, carteiras, setores, demandas e documentos fiscais em um fluxo de trabalho centralizado. O sistema oferece recursos para capturar documentos NF-e e NFS-e, organizar arquivos, extrair dados fiscais e apoiar a conferência de valores e regras.

O produto foi concebido para reduzir tarefas repetitivas e melhorar a visibilidade operacional da equipe. A decisão contábil continua sob responsabilidade do profissional: os resultados do sistema devem ser revisados conforme o processo e as regras aplicáveis a cada cliente.

### Descrição curta

> **Renova organiza a rotina fiscal do escritório em um só lugar — da captura de documentos à conferência e ao acompanhamento por cliente.**

### Proposta de valor

Dar às equipes contábeis uma visão organizada e rastreável de documentos e atividades fiscais por cliente, com automação onde há suporte técnico e revisão humana onde a decisão exige contexto profissional.

### Mensagem principal

**Mais clareza para cuidar da rotina fiscal.**

---

## 2. Problema e oportunidade

Rotinas fiscais podem envolver documentos distribuídos entre clientes, diferentes formatos de arquivo, acompanhamento de vencimentos, captura em portais externos e conferência manual de dados. Quando essas etapas ficam isoladas, a equipe pode gastar tempo alternando entre ferramentas e reconstruindo o contexto de cada cliente.

Renova concentra parte desse trabalho em uma experiência comum para:

- organizar documentos e demandas por cliente, carteira e setor;
- acompanhar estados de processamento e revisão;
- reduzir redigitação por meio de captura e parsing de documentos suportados;
- apoiar a conferência fiscal com dados estruturados e trilhas de auditoria;
- dar aos responsáveis uma visão operacional consolidada.

Esses benefícios são objetivos do produto, não uma promessa de economia de tempo quantificada ou de resultado tributário garantido.

---

## 3. Público e perfis de uso

### Público prioritário sugerido

- escritórios de contabilidade que administram documentos e obrigações de vários clientes;
- equipes fiscais que precisam acompanhar captura, processamento e conferência;
- gestores que distribuem clientes e demandas entre equipes.

O foco regional e a cobertura de regras devem ser apresentados com transparência: a implementação fiscal inclui regras com foco em Pernambuco e recursos para NF-e/NFS-e; a abrangência de cada regra depende da configuração e da validação do caso.

### Perfis de uso

O modelo atual contempla níveis de acesso equivalentes a administrador principal, administrador, gerente, coordenador, usuário comum e atendimento. As permissões efetivas são definidas pela configuração do tenant, das carteiras, dos setores e dos recursos autorizados.

| Perfil operacional      | Necessidade principal                                           |
| ----------------------- | --------------------------------------------------------------- |
| Administração           | Configurar usuários, acessos e estrutura operacional            |
| Gestão e coordenação    | Acompanhar carteiras, setores, documentos e demandas            |
| Equipe fiscal/contábil  | Consultar documentos, revisar extrações e apoiar conferências   |
| Atendimento/solicitante | Registrar ou acompanhar solicitações dentro do acesso concedido |

Os nomes acima são descrições de uso; não substituem a matriz de permissões implementada.

---

## 4. Capacidades do produto

| Área                    | Capacidade observada                                                                         | Situação e ressalvas                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Clientes e organização  | Cadastro de clientes, carteiras e setores; associação entre clientes, responsáveis e equipes | Implementado; conclusão formal da revisão de RBAC granular permanece registrada como trabalho pendente          |
| Demandas                | Registro, distribuição e acompanhamento de demandas por cliente e setor                      | Fluxos e estados presentes no sistema; permissões dependem do perfil e da associação                            |
| Documentos              | Listagem paginada, busca, filtros, categorias, estados, vencimentos e seleção em lote        | Disponível na interface Documentos                                                                              |
| Captura NF-e            | Coletor fiscal e processamento com certificado do cliente                                    | Implementado no código; requer certificado válido, configuração e conectividade com o ambiente externo          |
| Captura NFS-e           | Integração com o Ambiente de Dados Nacional (ADN), acompanhamento de NSU e deduplicação      | Endpoint e serviço implementados; disponibilidade depende de certificado e serviço do ADN                       |
| Parsing fiscal          | Leitura e normalização de XML para NF-e e NFS-e                                              | Implementado para os formatos atendidos pelo parser                                                             |
| Conferência e auditoria | Comparação de dados fiscais, cálculo de valores e registro do resultado                      | Ferramenta de apoio; requer revisão profissional e regras aplicáveis ao cliente                                 |
| Relatórios              | Geração de relatório de conferência em PDF                                                   | Gerador presente no sistema                                                                                     |
| Download e exportação   | Download individual e exportação ZIP de documentos selecionados                              | Sujeito a autorização; lote limitado a 50 documentos e arquivos não liberados não devem ser incluídos           |
| OCR de DANFE em PDF     | Parser e endpoint de extração com Gemini                                                     | Backend implementado; não apresentar como fluxo de produto pronto até integrar e validar a interface de revisão |

### Fora do escopo atual

- emissão de notas fiscais de venda;
- gestão de folha de pagamento;
- promessa de recuperação de crédito ou substituição da análise do contador.

---

## 5. Jornada operacional de referência

1. **Organização do escritório:** usuários, clientes, carteiras e setores são configurados de acordo com o processo do escritório.
2. **Acesso por responsabilidade:** o usuário consulta os recursos autorizados para seu perfil e sua associação operacional.
3. **Entrada de documentos:** documentos podem ser enviados ou capturados pelos fluxos fiscais disponíveis.
4. **Processamento:** XMLs suportados são interpretados para extrair chaves, datas, emitentes, destinatários e valores relevantes.
5. **Conferência:** a equipe consulta os dados, acompanha estados e revisa divergências ou informações extraídas.
6. **Auditoria e acompanhamento:** resultados e eventos operacionais apoiam a tomada de decisão e a priorização do trabalho.
7. **Compartilhamento controlado:** documentos podem ser visualizados, baixados ou exportados conforme permissões.

### Captura de NFS-e Nacional

O fluxo de NFS-e recebe uma solicitação para um cliente autorizado, usa o certificado associado ao cliente para comunicação mTLS com o ADN, acompanha o NSU e processa documentos retornados. A integração depende de certificado válido, configuração do ambiente e disponibilidade do serviço governamental.

### Extração de DANFE em PDF

O código possui um endpoint que recupera o PDF do Storage, chama o parser com Gemini e persiste os dados extraídos para revisão. Como o fluxo ainda não está conectado à experiência completa da interface, esta capacidade é **experimental/pendente de integração** e não deve ser anunciada como funcionalidade pronta ao usuário.

---

## 6. Visão de arquitetura

```mermaid
flowchart LR
    U[Equipe do escritório] --> WEB[Interface web Renova]
    WEB --> API[Rotas e serviços da aplicação]
    API --> AUTH[Autenticação e autorização]
    API --> DOM[Serviços fiscais, documentos e demandas]
    DOM --> DB[(PostgreSQL via Prisma/Supabase)]
    DOM --> ST[Supabase Storage]
    DOM --> SEFAZ[SEFAZ / distribuição NF-e]
    DOM --> ADN[ADN / NFS-e Nacional]
    DOM -. OCR de PDF em integração .-> AI[Gemini]
    DOM --> JOBS[Workers e tarefas em segundo plano]
```

### Componentes tecnológicos observados

| Camada                    | Tecnologia/serviço                                          |
| ------------------------- | ----------------------------------------------------------- |
| Interface e aplicação web | Next.js 16 App Router, React 19 e TypeScript                |
| Dados                     | PostgreSQL, Prisma 5 e Supabase                             |
| Arquivos                  | Supabase Storage e links assinados de curta duração         |
| Autenticação              | NextAuth v5                                                 |
| Interface visual          | Tailwind CSS 4                                              |
| Captura fiscal            | Certificado digital e comunicação mTLS com serviços fiscais |
| Processamento de tarefas  | Workers e filas, incluindo pg-boss em fluxos do sistema     |
| OCR de DANFE              | Gemini, ainda sem ciclo completo integrado à interface      |

### Modelo conceitual

As principais entidades incluem tenant, usuário, cliente, setor, carteira, associação de cliente à carteira, documento, categoria, certificado digital, evento de auditoria, cálculo e demanda. A aplicação relaciona documentos e operações aos clientes e às permissões concedidas.

---

## 7. Segurança, privacidade e limites das afirmações

### Controles observados

- autenticação e autorização por perfil e escopo de acesso;
- verificação de acesso a cliente em fluxos de captura;
- permissão aplicada a operações de leitura, alteração e download;
- URLs assinadas com validade curta para acesso a arquivos;
- campos dedicados a dados protegidos de certificados e registro de eventos de uso;
- processamento de PDF em memória no endpoint de OCR.

Estes controles não equivalem, por si só, a certificação de segurança, conformidade regulatória, auditoria independente ou garantia de isolamento em todos os ambientes. A implantação deve revisar configurações, políticas do banco/Storage, gestão de segredos, retenção e permissões antes de uso comercial.

### Linguagem recomendada

**Pode-se dizer:**

- “Ajuda a organizar a operação fiscal por cliente.”
- “Oferece fluxos de captura para documentos fiscais suportados.”
- “Apoia a conferência com dados estruturados e registros operacionais.”
- “O acesso a documentos é condicionado às permissões configuradas.”

**Não afirmar sem evidência adicional:**

- “100% de precisão”, “zero erros” ou “compliance garantido”;
- valor ou percentual de crédito tributário recuperado;
- cobertura de todos os estados, municípios, regimes ou layouts fiscais;
- certificação ISO, SOC 2, LGPD ou homologação governamental;
- disponibilidade contínua ou integração em produção sem comprovação operacional;
- OCR de DANFE pronto para uso pela interface;
- que a plataforma substitui contador, consultoria jurídica ou validação fiscal.

---

## 8. Posicionamento e mensagens de marketing

### Frase de posicionamento

Para escritórios contábeis que precisam acompanhar documentos e rotinas fiscais de vários clientes, Renova reúne organização operacional, captura de documentos suportados e recursos de conferência em uma plataforma com acesso por responsabilidade.

### Texto institucional curto

**Renova Contabilidade** é uma plataforma para apoiar a gestão da rotina fiscal do escritório. Organize clientes, carteiras, setores, demandas e documentos; acompanhe fluxos de captura de NF-e e NFS-e; e use dados estruturados para apoiar a conferência da equipe. A disponibilidade de integrações depende dos certificados e ambientes configurados.

### Sugestão de chamada para página inicial

**Sua rotina fiscal, mais organizada.**<br />
Centralize documentos, acompanhe demandas e apoie a conferência fiscal por cliente, com fluxos de captura para os documentos suportados.

**CTA sugerido:** “Agende uma demonstração”

### Benefícios a demonstrar

1. **Organização:** uma visão da operação por cliente, carteira, setor e demanda.
2. **Acompanhamento:** estados e filtros ajudam a localizar documentos e atividades.
3. **Menos redigitação:** parsing e captura podem estruturar dados de documentos suportados.
4. **Conferência assistida:** valores e dados organizados ajudam o profissional a investigar diferenças.
5. **Acesso controlado:** permissões definem quem consulta, altera ou baixa documentos.

Não publicar métricas de produtividade, economia, precisão ou recuperação até que sejam medidas em operações representativas e tenham metodologia documentada.

---

## 9. Roteiro sugerido para demonstração

1. Apresentar a visão de carteira e como os clientes são organizados.
2. Abrir a central de documentos e mostrar busca, filtros, estados e paginação.
3. Mostrar um documento XML de exemplo e os dados estruturados disponíveis.
4. Demonstrar a conferência fiscal e explicar o papel da revisão profissional.
5. Apresentar a captura de NFS-e como fluxo dependente de certificado e ambiente externo.
6. Mostrar o relatório de conferência e a exportação autorizada.
7. Encerrar explicando o que está ativo, o que depende de configuração e o que ainda está em integração.

**Não demonstrar com dados reais de clientes sem autorização.** Usar dados sintéticos e certificados/ambientes de homologação sempre que possível.

---

## 10. Perguntas frequentes para apresentação

### Renova emite notas fiscais?

Não. O foco atual é organização, captura e conferência de documentos fiscais; emissão de notas de venda está fora do escopo descrito.

### O sistema substitui o contador?

Não. Ele apoia a organização e a conferência; interpretação, aprovação e decisão profissional continuam sob responsabilidade da equipe contábil.

### A captura funciona sem certificado?

Os fluxos que usam mTLS dependem de certificado válido e de configuração adequada do cliente e do ambiente externo.

### O sistema atende todos os municípios e estados?

Não se deve afirmar cobertura universal. A cobertura deve ser confirmada para cada integração, regra fiscal, localidade e formato suportado.

### O OCR de DANFE está disponível?

Há implementação de backend para extração de PDF, mas a integração com o fluxo de interface e revisão ainda está pendente. Não apresentar como recurso pronto.

### Há garantia de recuperação de tributos?

Não. A plataforma pode apoiar a identificação e conferência de informações, mas não garante recuperação, elegibilidade ou resultado tributário.

---

## 11. Requisitos de produto para comunicação comercial

Antes de apresentar uma capacidade como disponível ao cliente, confirmar:

- o fluxo está integrado à interface e acessível ao perfil esperado;
- as permissões e o escopo do cliente foram validados;
- o ambiente externo e as credenciais necessários estão configurados;
- existem testes do fluxo completo, não apenas do parser ou endpoint;
- mensagens de erro, estados de revisão e recuperação de falhas estão claros;
- limites de volume, formatos e regiões suportadas foram documentados;
- materiais de demonstração usam dados fictícios ou autorizados.

### Próximos itens que afetam a prontidão comercial

- integrar e validar o fluxo de OCR de DANFE com a interface;
- concluir a revisão planejada de RBAC granular e hierarquia multitenant;
- harmonizar a identificação oficial da versão do produto;
- confirmar prontidão operacional, suporte, monitoramento e procedimentos de implantação antes de prometer disponibilidade.

---

## 12. Referências internas

- `README.md` — resumo de funcionalidades e configuração do repositório.
- `.planning/PROJECT.md` — estado do produto, capacidades confirmadas e itens ativos.
- `docs/ARCHITECTURE.md` — arquitetura técnica de alto nível.
- `src/app/api/nfse/capture/route.ts` e `src/nfse/NfseCaptureService.ts` — fluxo de captura NFS-e.
- `src/app/api/documents/[id]/parse-pdf/route.ts` e `src/lib/parser/gemini-danfe-parser.ts` — implementação parcial de OCR.
- `src/app/(auth)/documentos/page.tsx` e `src/app/api/documents/route.ts` — central de documentos e consulta.
- `prisma/schema.prisma` — entidades, relacionamentos, estados e níveis de acesso.

---

_Documento preparado para apresentação e marketing com base no estado do repositório em 31/12/2026. Revisar as alegações comerciais sempre que as capacidades, integrações ou estado de implantação mudarem._
