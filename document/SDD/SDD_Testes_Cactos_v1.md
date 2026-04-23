

**CONTABILIDADE CACTOS**

Sistema de Gestão Documental

**SOFTWARE DESIGN DOCUMENT — TESTES**

**SDD\_Testes\_Cactos\_v1 — Dados de Desenvolvimento & Segurança**

| Versão | SDD\_Testes\_Cactos\_v1 |
| :---- | :---- |
| **Tipo** | Documento de Testes de Desenvolvimento e Segurança |
| **Baseado em** | SDD v2.0 a v5.0 — Contabilidade Cactos |
| **Ambiente** | **DESENVOLVIMENTO — Nunca usar em produção** |
| **Responsável** | Caio Miranda de Vasconcelos |
| **Data** | 2025 |

**🔒  ATENÇÃO — Este documento contém credenciais e dados de teste. Uso exclusivo em ambiente de desenvolvimento local. NUNCA commitar no repositório. Adicionar ao .gitignore.**

"Testes bem documentados hoje evitam incidentes de segurança amanhã."

# **1\. Visão Geral do Documento de Testes**

## **1.1 Propósito**

Este documento consolida todos os dados necessários para executar testes de desenvolvimento do Sistema de Gestão Documental da Contabilidade Cactos. Inclui credenciais de usuários mockados com hashes bcrypt reais, estrutura de carteiras para validar isolamento multitenant (RBAC v5.0), dados documentais com metadados JSONB por categoria (Taxonomia v5.0), planilhas de cálculo tributário com resultado verificado e cenários de auditoria com comportamento esperado.

## **1.2 Cobertura por Módulo do SDD**

| Módulo Testado | Versão SDD de Referência | Seção neste Documento |
| :---- | :---- | :---- |
| Autenticação & Hash bcrypt | v2.0 §6.1 (RNF-SEC-01) | §2 — Usuários e Credenciais |
| RBAC \+ Carteiras Multitenant | v5.0 §3 | §3 — Carteiras e Isolamento |
| Permissões Granulares por Categoria | v5.0 §3.2 | §4 — Permissões Documentais |
| Taxonomia e extra\_metadata JSONB | v5.0 §4 | §5 — Dados Documentais Mock |
| Cálculo Tributário verification | v5.0 §5 | §6 — Planilha de Cálculo |
| Storage & Presigned URLs | v4.0 §3.2 | §7 — Cenários de Storage |
| Auditoria READ/DOWNLOAD | v4.0 §6 | §7 — Cenários de Auditoria |
| Seed SQL completo | v2.0–v5.0 schemas | §8 — Script de Seed |

⚠  Este documento NÃO deve ser versionado em branches de produção. Recomenda-se armazená-lo apenas localmente ou em um repositório de testes separado com acesso restrito.

# **2\. Perfis de Usuários para Teste (RBAC v5.0)**

🔒  RNF-SEC-01 (SDD v2.0 §6.1): Todas as senhas são hasheadas com bcrypt, salt rounds \= 12\. Os hashes abaixo são reais e foram gerados no momento da criação deste documento. As senhas nunca são armazenadas em texto plano.

## **2.1 Senhas em Texto Plano (Apenas para Ambiente Dev)**

✗  NUNCA usar estas senhas em produção. Rotacionar imediatamente ao promover para staging ou produção. Adicionar ao .env.test — nunca ao .env.production.

| Nome Completo | Email | Role | Papel Carteira | Senha (Dev) |
| :---- | :---- | :---: | :---: | :---- |
| **Carlos Admin** | admin@cactos.com.br | **Admin** | N/A | CactosAdmin@2025\! |
| **Roberto Lead** | r.lead@cactos.com.br | **Contador** | Lead | **CactosLead@2025\!** |
| **Fernanda Contador** | f.cont@cactos.com.br | **Contador** | Contador | **CactosCont@2025\!** |
| **Bruno Auxiliar** | b.aux@cactos.com.br | **Auxiliar** | Auxiliar | **CactosAux@2025\!** |

## **2.2 Análise de Força das Senhas**

| Senha | Comprimento | Maiúsculas | Números | Especiais | Classificação |
| :---- | :---: | :---: | :---: | :---: | :---: |
| CactosAdmin@2025\! | 17 chars | ✓ | ✓ (4) | ✓ @\! | **Forte** |
| CactosLead@2025\! | 16 chars | ✓ | ✓ (4) | ✓ @\! | **Forte** |
| CactosCont@2025\! | 16 chars | ✓ | ✓ (4) | ✓ @\! | **Forte** |
| CactosAux@2025\! | 15 chars | ✓ | ✓ (4) | ✓ @\! | **Forte** |

## **2.3 Hashes bcrypt Reais (salt rounds \= 12\)**

🔒  Hashes gerados em 2025 com salt único por usuário. Copie diretamente para o seed SQL (§8) ou para o arquivo .env.test. Verificar com: bcrypt.compareSync(senha, hash) \=== true.

**Carlos Admin — admin@cactos.com.br — Admin**

Senha:  CactosAdmin@2025\!  
Hash:   $2b$12$p49G7/nw6JiByDUVSfjHC.Gy6WtpJE1StYPe69vn6SE/auryaKCnq  
Rounds: 12 | Algoritmo: bcrypt | Verificação: bcrypt.compareSync() \=\> true

**Roberto Lead — r.lead@cactos.com.br — Contador / Lead**

Senha:  CactosLead@2025\!  
Hash:   $2b$12$XB4FUv619g8YAbPtkSBhfuRHfoJKdHY9abiUTUEQiM6V9zFSuewTy  
Rounds: 12 | Algoritmo: bcrypt | Verificação: bcrypt.compareSync() \=\> true

**Fernanda Contador — f.cont@cactos.com.br — Contador**

Senha:  CactosCont@2025\!  
Hash:   $2b$12$ElPKIopqpkSEyVbQq6QfH.CEe6D.NVsOtoUymTRB1dwhtFDF1UjZC  
Rounds: 12 | Algoritmo: bcrypt | Verificação: bcrypt.compareSync() \=\> true

**Bruno Auxiliar — b.aux@cactos.com.br — Auxiliar**

Senha:  CactosAux@2025\!  
Hash:   $2b$12$JImSBh9PhqgrPylXDxcRH.XUkn47Cs3EvyM6kBMtP4sIU4X1gNf3G  
Rounds: 12 | Algoritmo: bcrypt | Verificação: bcrypt.compareSync() \=\> true

## **2.4 Snippet de Verificação (TypeScript)**

// Verificação no console (Node.js / ts-node)  
import bcrypt from 'bcrypt'

const testCases \= \[  
  { email: 'admin@cactos.com.br',  pwd: 'CactosAdmin@2025\!', hash: '$2b$12$p49G7/nw6JiByDUVSfjHC.Gy6WtpJE1StYPe69vn6SE/auryaKCnq' },  
  { email: 'r.lead@cactos.com.br', pwd: 'CactosLead@2025\!', hash: '$2b$12$XB4FUv619g8YAbPtkSBhfuRHfoJKdHY9abiUTUEQiM6V9zFSuewTy' },  
  { email: 'f.cont@cactos.com.br', pwd: 'CactosCont@2025\!', hash: '$2b$12$ElPKIopqpkSEyVbQq6QfH.CEe6D.NVsOtoUymTRB1dwhtFDF1UjZC' },  
  { email: 'b.aux@cactos.com.br',  pwd: 'CactosAux@2025\!',  hash: '$2b$12$JImSBh9PhqgrPylXDxcRH.XUkn47Cs3EvyM6kBMtP4sIU4X1gNf3G' },  
\]

for (const tc of testCases) {  
  const ok \= bcrypt.compareSync(tc.pwd, tc.hash)  
  console.log(\`${tc.email}: ${ok ? "✓ PASS" : "✗ FAIL"}\`)  
}

// Saída esperada:  
// admin@cactos.com.br:  ✓ PASS  
// r.lead@cactos.com.br: ✓ PASS  
// f.cont@cactos.com.br: ✓ PASS  
// b.aux@cactos.com.br:  ✓ PASS

# **3\. Estrutura de Carteiras e Isolamento Multitenant (v5.0)**

⚠  Testar o isolamento de carteiras é o cenário mais crítico do RBAC v5.0: Fernanda (Carteira B) NÃO deve enxergar dados da Carteira A, mesmo que acesse endpoints válidos com JWT próprio.

## **3.1 Diagrama de Carteiras e Membros**

┌─────────────────────────────────────────────────────────────────┐  
│                    SISTEMA CACTOS (DEV)                         │  
│                                                                 │  
│  ★ Carlos Admin (admin@cactos.com.br) — Acesso a TUDO          │  
│    Não pertence a nenhuma carteira — bypassa user\_can\_access()  │  
│                                                                 │  
├────────────────────────┬────────────────────────────────────────┤  
│                        │                                        │  
│  📁 CARTEIRA A         │  📁 CARTEIRA B                        │  
│     "Varejo"           │     "Tecnologia"                      │  
│                        │                                        │  
│  Membros:              │  Membros:                              │  
│  ● Roberto Lead        │  ● Fernanda Contador                  │  
│    (role: lead)        │     (role: contador)                  │  
│  ● Bruno Auxiliar      │                                        │  
│    (role: auxiliar)    │                                        │  
│                        │                                        │  
│  Clientes:             │  Clientes:                             │  
│  ● Empresa Alfa        │  ● Tech Beta Soluções S/A             │  
│    Comércio Ltda       │     CNPJ: 44.555.666/0001-77          │  
│    CNPJ: 11.222.333/   │     Status: Ativo                     │  
│    0001-44             │                                        │  
│    Status: Ativo       │                                        │  
│                        │                                        │  
├────────────────────────┴────────────────────────────────────────┤  
│  ⚠  Fernanda (Carteira B) → Empresa Alfa (Carteira A)          │  
│     user\_can\_access\_client() \== false → HTTP 403 Forbidden      │  
└─────────────────────────────────────────────────────────────────┘

## **3.2 Dados das Carteiras**

| Campo | Carteira A — Varejo | Carteira B — Tecnologia | Observação |
| :---- | :---- | :---- | :---- |
| **id (UUID)** | cart-aaaa-0001-varejo-0000 | cart-bbbb-0001-tech-00000 | *UUID mockado para o seed SQL* |
| **name** | Carteira Varejo | Carteira Tecnologia | *Identificador humano* |
| **description** | Clientes do segmento varejista | Clientes de tecnologia e software | *Descritivo da carteira* |
| **created\_by** | Carlos Admin | Carlos Admin | *Somente Admin pode criar carteiras (v5 §3.1)* |
| **is\_active** | true | true | *Ambas ativas para os testes* |

## **3.3 Dados dos Clientes Mock**

| Campo | Cliente 01 — Carteira A (Varejo) | Cliente 02 — Carteira B (Tecnologia) |
| :---- | :---- | :---- |
| **id (UUID)** | clie-aaaa-alfa-0001-000000 | clie-bbbb-beta-0002-000000 |
| **razao\_social** | Empresa Alfa Comércio Ltda | Tech Beta Soluções S/A |
| **nome\_fantasia** | Alfa Comércio | Tech Beta |
| **cnpj** | 11222333000144 | 44555666000177 |
| **cnpj (formatado)** | 11.222.333/0001-44 | 44.555.666/0001-77 |
| **email** | contato@alfacomercio.com.br | contato@techbeta.com.br |
| **telefone** | (81) 3000-0001 | (11) 4000-0002 |
| **responsible\_user\_id** | Roberto Lead (r.lead@cactos.com.br) | Fernanda Contador (f.cont@cactos.com.br) |
| **portfolio\_id** | cart-aaaa-0001-varejo-0000 | cart-bbbb-0001-tech-00000 |
| **status** | ativo | ativo |
| **regime tributário** | Simples Nacional | Lucro Presumido |

## **3.4 Cenários de Isolamento a Validar**

| \# | Cenário | Resultado Esperado | Função SQL Verificada |
| :---: | :---- | :---- | :---- |
| **1** | Roberto Lead acessa Empresa Alfa (Carteira A — própria) | **HTTP 200 — dados retornados** | user\_can\_access\_client() \= true |
| **2** | Fernanda Contador acessa Tech Beta (Carteira B — própria) | **HTTP 200 — dados retornados** | user\_can\_access\_client() \= true |
| **3** | Fernanda Contador acessa Empresa Alfa (Carteira A — outra) | **HTTP 403 Forbidden** | user\_can\_access\_client() \= false |
| **4** | Bruno Auxiliar acessa Empresa Alfa (Carteira A — membro) | **HTTP 200 — dados retornados** | user\_can\_access\_client() \= true |
| **5** | Bruno Auxiliar acessa Tech Beta (Carteira B — não membro) | **HTTP 403 Forbidden** | user\_can\_access\_client() \= false |
| **6** | Carlos Admin acessa qualquer cliente | **HTTP 200 — sempre** | Bypass: role \= "admin" |
| **7** | Fernanda tenta listar documentos da Empresa Alfa via GET /api/documents?client\_id=... | **HTTP 403 Forbidden** | Middleware RBAC no endpoint |
| **8** | Roberto Lead aprova planilha de cálculo (role=lead) | **HTTP 200 — aprovado** | portfolio\_members.role\_in\_portfolio \= lead |
| **9** | Bruno Auxiliar tenta aprovar planilha de cálculo (role=auxiliar) | **HTTP 403 Forbidden** | check\_document\_permission() \= false |

# **4\. Permissões Granulares por Categoria (v5.0 §3.2)**

⬡  A tabela document\_permissions permite que Roberto Lead (Carteira A) conceda permissão de visualização de documentos fiscais para Bruno Auxiliar, mas NÃO para planilhas de honorários.

## **4.1 Configuração de Permissões para Testes**

| Usuário | Cliente | Categoria | Ver | Upload | Download | Deletar |
| :---- | :---- | :---- | :---: | :---: | :---: | :---: |
| Bruno Auxiliar | Alfa Comércio | FISCAL (NULL=todas) | **✓** | **✓** | **✓** | **✗** |
| Bruno Auxiliar | Alfa Comércio | CALC.HONOR | **✗** | **✗** | **✗** | **✗** |
| Roberto Lead | Alfa Comércio | TODAS (NULL) | **✓** | **✓** | **✓** | **✓** |
| Fernanda Contador | Tech Beta | TODAS (NULL) | **✓** | **✓** | **✓** | **✓** |
| Fernanda Contador | Alfa Comércio | Qualquer | **✗** | **✗** | **✗** | **✗** |
| Carlos Admin | Qualquer | Qualquer | **✓** | **✓** | **✓** | **✓** |

✗  A linha em vermelho (Fernanda → Alfa Comércio) representa o cenário de isolamento multitenant — não existe registro em document\_permissions pois user\_can\_access\_client() já bloqueia antes.

# **5\. Dados Documentais Mock — Taxonomia v5.0**

## **5.A — Guia de FGTS (FISCAL.FED.FGTS)**

| Campo | Valor Mock |
| :---- | :---- |
| **id (UUID)** | doc-fgts-aaaa-0001-032025 |
| **client\_id** | clie-aaaa-alfa-0001-000000 (Empresa Alfa Comércio Ltda) |
| **category\_id** | cat-fiscal-fed-fgts-000001 (FISCAL.FED.FGTS) |
| **uploaded\_by** | Roberto Lead (r.lead@cactos.com.br) |
| **file\_name** | guia\_fgts\_032025.pdf |
| **file\_url** | (gerada via presigned URL — TTL 900s) |
| **storage\_path** | clie-aaaa-alfa/2025/03/doc-fgts-aaaa-0001-032025.pdf |
| **file\_size** | 245760 (bytes — \~240KB) |
| **mime\_type** | application/pdf |
| **reference\_month** | 2025-03-01 |
| **due\_date** | 2025-04-07 |
| **status** | pendente |
| **version\_number** | 1 |
| **version\_of** | (null — primeira versão) |
| **search\_vector** | (gerado automaticamente: "guia fgts 032025 fiscal federal") |

**extra\_metadata (JSONB — validado pelo schema FISCAL.FED.FGTS):**

{  
  "competencia":   "2025-03",  
  "codigo\_barras": "85890000001012345678901234567890123456789012",  
  "valor\_total":   1250.50  
}

// Validação Zod (v5.0 §4.3):  
// competencia:   z.string().regex(/^\\d{4}-\\d{2}$/) \=\> "2025-03" ✓  
// codigo\_barras: z.string().min(44).max(48)         \=\> 44 chars  ✓  
// valor\_total:   z.number().positive()               \=\> 1250.50   ✓

## **5.B — Nota Fiscal de Produto (NF.NFE)**

| Campo | Valor Mock |
| :---- | :---- |
| **id (UUID)** | doc-nfe-bbbb-0002-032025 |
| **client\_id** | clie-bbbb-beta-0002-000000 (Tech Beta Soluções S/A) |
| **category\_id** | cat-nf-nfe-000002 (NF.NFE) |
| **uploaded\_by** | Fernanda Contador (f.cont@cactos.com.br) |
| **file\_name** | nfe\_compra\_001.xml |
| **mime\_type** | application/xml |
| **reference\_month** | 2025-03-01 |
| **status** | processado |
| **version\_number** | 1 |

**extra\_metadata (JSONB — validado pelo schema NF.NFE):**

{  
  "numero\_nfe":   "000000001",  
  "chave\_acesso": "35250311222333000144550010000000011234567890",  
  "cfop":         "1102",  
  "valor\_total":  5000.00  
}

// Validação Zod (v5.0 §4.3):  
// numero\_nfe:   z.string().min(1).max(9)   \=\> "000000001" ✓ (9 chars)  
// chave\_acesso: z.string().length(44)       \=\> 44 chars    ✓  
// cfop:         z.string().regex(/^\\d{4}$/) \=\> "1102"      ✓  
// valor\_total:  z.number().positive()        \=\> 5000.00     ✓

## **5.D — Certidão Negativa (CERT.CND)**

| Campo | Valor Mock |
| :---- | :---- |
| **id (UUID)** | doc-cnd-cccc-0003-032025 |
| **client\_id** | clie-aaaa-alfa-0001-000000 (Empresa Alfa Comércio Ltda) |
| **category\_id** | cat-cert-cnd-000003 (CERT.CND) |
| **uploaded\_by** | Roberto Lead (r.lead@cactos.com.br) |
| **file\_name** | cnd\_receita\_federal.pdf |
| **mime\_type** | application/pdf |
| **due\_date** | 2025-09-14 |
| **status** | processado |
| **version\_number** | 1 |

**extra\_metadata (JSONB — validado pelo schema CERT.CND):**

{  
  "orgao\_emissor":   "Receita Federal",  
  "validade":        "2025-09-14T23:59:59Z",  
  "numero\_certidao": "RFB-2025-999888"  
}

// Validação Zod (v5.0 §4.3):  
// orgao\_emissor:   z.string().min(2)     \=\> "Receita Federal"    ✓  
// validade:        z.string().datetime() \=\> ISO 8601 completo     ✓  
// numero\_certidao: z.string().min(1)     \=\> "RFB-2025-999888"   ✓

// ATENÇÃO: due\_date \= "2025-09-14" → Cron de vencimento verifica  
// este campo diariamente. Após 14/09/2025: status → "vencido"

# **6\. Planilha de Cálculo Tributário (v5.0 §5)**

∑  Módulo de Cálculo v5.0 (SDD v5.0 §5.1): entidade calculation\_sheets. Os valores abaixo foram calculados e verificados matematicamente. O campo final\_tax é gerado automaticamente via GENERATED ALWAYS AS no PostgreSQL.

## **6.1 Dados da Planilha Mock — Março/2025 (Empresa Alfa)**

| Campo | Valor |
| :---- | :---- |
| **id (UUID)** | calc-aaaa-alfa-0001-032025 |
| **client\_id** | clie-aaaa-alfa-0001-000000 (Empresa Alfa Comércio Ltda) |
| **reference\_month** | 2025-03-01 (competência: Março/2025) |
| **tax\_rule\_version\_id** | taxrule-simples-faixa2-2025 (Simples Nacional Faixa 2 — 2025\) |
| **gross\_revenue** | 10000000 (centavos) \= R$ 100.000,00 |
| **deductions** | 0 (centavos) \= R$ 0,00 (sem deduções neste período) |
| **taxable\_base** | 10000000 (GENERATED: gross\_revenue \- deductions) |
| **tax\_rate\_bps** | 730 (basis points) \= 7,30% |
| **final\_tax** | **730000 (GENERATED: 10000000 × 730 ÷ 10000\) \= R$ 7.300,00** |
| **status** | draft (aguardando revisão por Roberto Lead) |
| **calculated\_by** | Fernanda Contador (f.cont@cactos.com.br) |
| **reviewed\_by** | (null — ainda não revisado) |
| **approved\_by** | (null — ainda não aprovado) |
| **document\_id** | (null — PDF do DAS ainda não gerado) |
| **notes** | Cálculo inicial para conferência. RBT12: R$ 900.000 (últimos 12 meses). |

## **6.2 Verificação Matemática do Cálculo**

// ═══════════════════════════════════════════════════════════  
// VERIFICAÇÃO MANUAL — Simples Nacional Faixa 2 (2025)  
// ═══════════════════════════════════════════════════════════

// Dados de entrada:  
gross\_revenue  \= 10\_000\_000  // R$ 100.000,00 em centavos  
deductions     \= 0  
tax\_rate\_bps   \= 730         // 7,30% \= 730/10000

// Cálculo (mirrors PostgreSQL GENERATED ALWAYS AS):  
taxable\_base   \= gross\_revenue \- deductions  
               \= 10\_000\_000 \- 0  
               \= 10\_000\_000 centavos  (R$ 100.000,00)

final\_tax      \= (taxable\_base \* tax\_rate\_bps) / 10\_000  
               \= (10\_000\_000 \* 730\) / 10\_000  
               \= 7\_300\_000\_000 / 10\_000  
               \= 730\_000 centavos  
               \= R$ 7.300,00

// ✓ Resultado verificado: R$ 7.300,00 (730000 centavos)

// Representação em formato REAL (não usar para persistência):  
// final\_tax\_reais \= 730\_000 / 100 \= R$ 7.300,00

// Contexto da regra tributária (tax\_rule\_versions):  
// Regime: Simples Nacional | Faixa: 2  
// RBT12: R$ 180.000,01 a R$ 360.000,00  
// Alíquota: 7,30% | Parcela a Deduzir: R$ 5.940,00  
// Legal: LC 123/2006, Anexo I, Resolução CGSN 140/2018

## **6.3 Fórmula Completa com Parcela a Deduzir (Simples Nacional)**

∑  O Simples Nacional usa uma fórmula com parcela a deduzir para calcular a alíquota efetiva. A planilha mock usa a fórmula simplificada (sem parcela) para facilitar a verificação inicial em testes.

// Fórmula COMPLETA do Simples Nacional (para referência)  
// Alíquota Efetiva \= ((RBT12 × Aliq) \- PD) / RBT12

// Onde:  
// RBT12 \= Receita Bruta Total dos últimos 12 meses  
// Aliq  \= Alíquota nominal da faixa (7,30% \= 0.073)  
// PD    \= Parcela a Deduzir da faixa 2 \= R$ 5.940,00

// Exemplo com RBT12 \= R$ 900.000 (nota do campo "notes"):  
const RBT12 \= 90\_000\_000  // R$ 900.000 em centavos  
const aliq  \= 0.073       // 7,30%  
const PD    \= 594\_000     // R$ 5.940 em centavos

const aliq\_efetiva \= ((RBT12 \* aliq) \- PD) / RBT12  
                   \= ((90\_000\_000 \* 0.073) \- 594\_000) / 90\_000\_000  
                   \= (6\_570\_000 \- 594\_000) / 90\_000\_000  
                   \= 5\_976\_000 / 90\_000\_000  
                   \= 0.0664  → 6,64%

// Imposto sobre faturamento do mês (R$ 100.000):  
// final\_tax \= 10\_000\_000 \* 0.0664 \= 664\_000 centavos \= R$ 6.640,00

// NOTA: O mock usa a alíquota nominal (7,30%) para simplificar.  
// Em produção, usar a fórmula com parcela a deduzir acima.

## **6.4 Regra Tributária Associada (tax\_rule\_versions mock)**

// Seed data: tax\_rule\_versions  
{  
  "id":            "taxrule-simples-faixa2-2025",  
  "tax\_type":      "SIMPLES\_NACIONAL",  
  "version\_label": "Simples Nacional 2025 — Faixa 2 (Comércio)",  
  "valid\_from":    "2025-01-01",  
  "valid\_until":    null,  
  "is\_current":     true,  
  "legal\_basis":   "LC 123/2006, Anexo I, Res. CGSN 140/2018",  
  "rate\_formula": {  
    "regime":         "SIMPLES\_NACIONAL",  
    "faixa":           2,  
    "rbt12\_min":       18000000,  
    "rbt12\_max":       36000000,  
    "aliquota\_bps":    730,  
    "parcela\_deduzir": 594000,  
    "tributos": {  
      "COFINS": "2.19",  
      "PIS":    "0.47",  
      "CPP":    "4.00",  
      "ISS":    "0.64"  
    }  
  }  
}

# **7\. Cenários de Storage, Presigned URLs e Auditoria (v4.0)**

## **7.1 Cenário 1 — Geração de Presigned URL por Admin**

▶  Validar: Carlos Admin solicita link do PDF da Empresa Alfa → evento DOWNLOAD registrado em audit\_logs com user\_id, ip, entity\_id e metadata corretos.

// Cenário 1 — Request:  
GET /api/documents/doc-fgts-aaaa-0001-032025/signed-url  
Authorization: Bearer \<JWT\_CARLOS\_ADMIN\>  
x-forwarded-for: 192.168.1.100

// Resposta esperada (HTTP 200):  
{  
  "signedUrl": "https://xxx.supabase.co/storage/v1/object/sign/documents/...",  
  "expiresAt": "2025-03-14T14:47:05.000Z",  // NOW \+ 900s  
  "expiresIn": 900  
}

// Registro gerado em audit\_logs:  
{  
  "user\_id":     "\<UUID\_CARLOS\_ADMIN\>",  
  "action":      "DOWNLOAD",  
  "entity\_type": "document",  
  "entity\_id":   "doc-fgts-aaaa-0001-032025",  
  "ip\_address":  "192.168.1.100",  
  "metadata": {  
    "fileName":      "guia\_fgts\_032025.pdf",  
    "clientId":      "clie-aaaa-alfa-0001-000000",  
    "signedUrlTtl":  900,  
    "triggeredBy":   "button"  
  }  
}

## **7.2 Cenário 2 — Validação do TTL (900 Segundos)**

▶  Validar que a URL expira exatamente após 15 minutos. Testar acesso em T+0, T+899s (deve funcionar) e T+901s (deve retornar 400 Bad Request do Supabase).

// Script de teste de TTL (Node.js / ts-node)

const { signedUrl, expiresAt } \= await fetch("/api/documents/doc-fgts-.../signed-url",  
  { headers: { Authorization: "Bearer \<JWT\_CARLOS\>" } }  
).then(r \=\> r.json())

// T+0: Deve retornar o PDF  
const t0 \= await fetch(signedUrl)  
console.assert(t0.status \=== 200, "T+0: deve ser 200")

// T+899s: Deve ainda retornar o PDF  
await sleep(899\_000)  
const t899 \= await fetch(signedUrl)  
console.assert(t899.status \=== 200, "T+899s: deve ser 200")

// T+901s: URL expirada — deve retornar erro  
await sleep(2\_000)  
const t901 \= await fetch(signedUrl)  
console.assert(t901.status \=== 400, "T+901s: deve ser 400 (expirado)")  
console.log("✓ TTL de 900 segundos validado com sucesso")

// Verificar expiresAt:  
const diff \= new Date(expiresAt).getTime() \- Date.now()  
console.assert(Math.abs(diff \- 900\_000) \< 5\_000, "expiresAt deve ser NOW \+ 900s")

## **7.3 Cenário 3 — Bloqueio por Isolamento de Carteira**

✗  Fernanda Contador (Carteira B) tenta acessar documento da Empresa Alfa (Carteira A). user\_can\_access\_client() retorna false → middleware bloqueia ANTES de gerar a presigned URL.

// Cenário 3 — Request (Fernanda tentando acessar Empresa Alfa):  
GET /api/documents/doc-fgts-aaaa-0001-032025/signed-url  
Authorization: Bearer \<JWT\_FERNANDA\_CONTADOR\>

// Resposta esperada (HTTP 403):  
{  
  "error": "Forbidden",  
  "message": "Acesso negado: cliente não pertence à sua carteira."  
}

// Registro gerado em audit\_logs (acesso negado):  
{  
  "user\_id":     "\<UUID\_FERNANDA\>",  
  "action":      "READ",  
  "entity\_type": "document",  
  "entity\_id":   "doc-fgts-aaaa-0001-032025",  
  "metadata": {  
    "blocked":  true,  
    "reason":   "insufficient\_role",  
    "fileName": "guia\_fgts\_032025.pdf"  
  }  
}

// ⚠  IMPORTANTE: O log é registrado mesmo para acessos negados.  
// Isso permite auditar tentativas de acesso não autorizado.

## **7.4 Cenário 4 — Preview Inline com Renovação Automática**

// Cenário 4 — DocumentViewer monta e registra READ

// 1\. Componente monta → chama useSignedUrl(documentId)  
//    → GET /api/documents/doc-fgts-.../signed-url com action=READ

// Registro em audit\_logs (preview):  
{  
  "action":   "READ",  
  "metadata": { "fileName": "guia\_fgts\_032025.pdf", "preview": true }  
}

// 2\. Auto-refresh: aos 720s (900 \- 180s de margem)  
//    → Chama novamente GET signed-url  
//    → Novo log READ registrado

// 3\. Countdown visível no UI:  
//    \> 3 min:  cor padrão (text-secondary)  
//    ≤ 3 min:  warning (\#FFC107) — "Sessão expira em X:XX"  
//    ≤ 1 min:  error   (\#DC3545) — "Sessão expirando\!"  
//    \= 0:      Modal "Renovar acesso?" → \[Renovar\] \[Fechar\]

## **7.5 Cenário 5 — Upload com Scan Antivírus**

// Cenário 5 — Estados esperados durante o upload

// Fase 1: Upload chunks → status \= "uploading"  
// UI: Progress bar info (\#0DCAF0) com percentual

// Fase 2: Upload completo → Edge Function invocada → status \= "scanning"  
// UI: Borda roxa (\#A855F7) pulsando. "Verificando segurança..."

// Fase 3a: CLEAN → arquivo movido documents/ → status \= "pendente"  
// UI: Toast ✓ verde. Card com metadados editáveis.

// Fase 3b: INFECTED → arquivo deletado → status \= "virus\_detected"  
// UI: Banner vermelho (\#DC3545). Mensagem do vírus. Botão "Tentar outro arquivo".

// Para simular vírus em testes (ClamAV aceita arquivo EICAR):  
// Arquivo: eicar\_test.pdf (contendo a string EICAR test signature)  
// Resultado esperado: status \= "virus\_detected", arquivo removido  
// Não registrar em audit\_logs como CREATE (bloqueado antes)

# **8\. Script de Seed Completo — PostgreSQL**

🔒  Execute este script em: psql $DATABASE\_URL \-f seed\_dev.sql   |   OU via Prisma: prisma db seed   |   SOMENTE no banco de desenvolvimento. NUNCA em produção.

\-- ═══════════════════════════════════════════════════════════════════  
\-- SEED: seed\_dev.sql  
\-- Ambiente: DESENVOLVIMENTO APENAS  
\-- Compatível com: SDD v2.0 a v5.0  
\-- ═══════════════════════════════════════════════════════════════════

BEGIN;

\-- ── 1\. USUÁRIOS ────────────────────────────────────────────────────  
INSERT INTO users (id, email, password\_hash, full\_name, role, is\_active) VALUES  
(  
  'user-admin-carlos-0001-000000',  
  'admin@cactos.com.br',  
  '$2b$12$p49G7/nw6JiByDUVSfjHC.Gy6WtpJE1StYPe69vn6SE/auryaKCnq',  
  'Carlos Admin',  
  'admin',  
  true  
),(  
  'user-lead-roberto-0002-000000',  
  'r.lead@cactos.com.br',  
  '$2b$12$XB4FUv619g8YAbPtkSBhfuRHfoJKdHY9abiUTUEQiM6V9zFSuewTy',  
  'Roberto Lead',  
  'contador',  
  true  
),(  
  'user-cont-fernanda-0003-00000',  
  'f.cont@cactos.com.br',  
  '$2b$12$ElPKIopqpkSEyVbQq6QfH.CEe6D.NVsOtoUymTRB1dwhtFDF1UjZC',  
  'Fernanda Contador',  
  'contador',  
  true  
),(  
  'user-aux-bruno-000004-0000000',  
  'b.aux@cactos.com.br',  
  '$2b$12$JImSBh9PhqgrPylXDxcRH.XUkn47Cs3EvyM6kBMtP4sIU4X1gNf3G',  
  'Bruno Auxiliar',  
  'auxiliar',  
  true  
)  
ON CONFLICT (email) DO UPDATE SET password\_hash \= EXCLUDED.password\_hash;

\-- ── 2\. CARTEIRAS ───────────────────────────────────────────────────  
INSERT INTO client\_portfolios (id, name, description, created\_by) VALUES  
(  
  'cart-aaaa-0001-varejo-0000000',  
  'Carteira Varejo',  
  'Clientes do segmento varejista',  
  'user-admin-carlos-0001-000000'  
),(  
  'cart-bbbb-0001-tech-000000000',  
  'Carteira Tecnologia',  
  'Clientes de tecnologia e software',  
  'user-admin-carlos-0001-000000'  
)  
ON CONFLICT (id) DO NOTHING;

\-- ── 3\. MEMBROS DAS CARTEIRAS ────────────────────────────────────────  
INSERT INTO portfolio\_members (portfolio\_id, user\_id, role\_in\_portfolio, granted\_by) VALUES  
('cart-aaaa-0001-varejo-0000000', 'user-lead-roberto-0002-000000', 'lead',      'user-admin-carlos-0001-000000'),  
('cart-aaaa-0001-varejo-0000000', 'user-aux-bruno-000004-0000000', 'auxiliar',  'user-admin-carlos-0001-000000'),  
('cart-bbbb-0001-tech-000000000', 'user-cont-fernanda-0003-00000', 'contador',  'user-admin-carlos-0001-000000')  
ON CONFLICT (portfolio\_id, user\_id) DO NOTHING;

\-- ── 4\. CLIENTES ─────────────────────────────────────────────────────  
INSERT INTO clients (id, cnpj, razao\_social, nome\_fantasia, email, telefone,  
  responsible\_user\_id, portfolio\_id, status) VALUES  
(  
  'clie-aaaa-alfa-0001-00000000', '11222333000144',  
  'Empresa Alfa Comércio Ltda', 'Alfa Comércio',  
  'contato@alfacomercio.com.br', '(81) 3000-0001',  
  'user-lead-roberto-0002-000000', 'cart-aaaa-0001-varejo-0000000', 'ativo'  
),(  
  'clie-bbbb-beta-0002-00000000', '44555666000177',  
  'Tech Beta Soluções S/A', 'Tech Beta',  
  'contato@techbeta.com.br', '(11) 4000-0002',  
  'user-cont-fernanda-0003-00000', 'cart-bbbb-0001-tech-000000000', 'ativo'  
)  
ON CONFLICT (cnpj) DO NOTHING;

\-- ── 5\. REGRA TRIBUTÁRIA ──────────────────────────────────────────────  
INSERT INTO tax\_rule\_versions (id, tax\_type, version\_label, valid\_from,  
  rate\_formula, legal\_basis, is\_current, created\_by) VALUES  
(  
  'taxrule-simples-faixa2-2025-00',  
  'SIMPLES\_NACIONAL',  
  'Simples Nacional 2025 — Faixa 2 (Comércio)',  
  '2025-01-01',  
  '{"regime":"SIMPLES\_NACIONAL","faixa":2,"rbt12\_min":18000000,  
   "rbt12\_max":36000000,"aliquota\_bps":730,"parcela\_deduzir":594000,  
   "tributos":{"COFINS":"2.19","PIS":"0.47","CPP":"4.00","ISS":"0.64"},  
   "legal\_basis":"LC 123/2006, Anexo I"}',  
  'LC 123/2006, Anexo I, Res. CGSN 140/2018',  
  true,  
  'user-admin-carlos-0001-000000'  
)  
ON CONFLICT (id) DO NOTHING;

\-- ── 6\. DOCUMENTOS MOCK ───────────────────────────────────────────────  
\-- (Requer tabela document\_categories populada via seed de categorias §4.2)  
INSERT INTO documents (id, client\_id, uploaded\_by, category\_id, file\_name,  
  file\_url, storage\_path, file\_size, mime\_type, reference\_month, due\_date,  
  status, version\_number, extra\_metadata) VALUES  
\-- Guia FGTS (Empresa Alfa)  
(  
  'doc-fgts-aaaa-0001-032025-0000',  
  'clie-aaaa-alfa-0001-00000000',  
  'user-lead-roberto-0002-000000',  
  (SELECT id FROM document\_categories WHERE code \= 'FISCAL.FED.FGTS'),  
  'guia\_fgts\_032025.pdf', 'pending\_signed\_url',  
  'clie-aaaa-alfa-0001-00000000/2025/03/doc-fgts-aaaa-0001-032025-0000.pdf',  
  245760, "application/pdf", "2025-03-01", "2025-04-07", "pendente", 1,  
  '{"competencia":"2025-03","codigo\_barras":"85890000001012345678901234567890123456789012","valor\_total":1250.50}'  
),  
\-- NF-e (Tech Beta)  
(  
  'doc-nfe-bbbb-0002-032025-00000',  
  'clie-bbbb-beta-0002-00000000',  
  'user-cont-fernanda-0003-00000',  
  (SELECT id FROM document\_categories WHERE code \= 'NF.NFE'),  
  'nfe\_compra\_001.xml', 'pending\_signed\_url',  
  'clie-bbbb-beta-0002-00000000/2025/03/doc-nfe-bbbb-0002-032025-00000.xml',  
  51200, "application/xml", "2025-03-01", null, "processado", 1,  
  '{"numero\_nfe":"000000001","chave\_acesso":"35250311222333000144550010000000011234567890","cfop":"1102","valor\_total":5000.00}'  
),  
\-- CND (Empresa Alfa)  
(  
  'doc-cnd-cccc-0003-032025-00000',  
  'clie-aaaa-alfa-0001-00000000',  
  'user-lead-roberto-0002-000000',  
  (SELECT id FROM document\_categories WHERE code \= 'CERT.CND'),  
  'cnd\_receita\_federal.pdf', 'pending\_signed\_url',  
  'clie-aaaa-alfa-0001-00000000/2025/03/doc-cnd-cccc-0003-032025-00000.pdf',  
  102400, "application/pdf", "2025-03-01", "2025-09-14", "processado", 1,  
  '{"orgao\_emissor":"Receita Federal","validade":"2025-09-14T23:59:59Z","numero\_certidao":"RFB-2025-999888"}'  
)  
ON CONFLICT (id) DO NOTHING;

\-- ── 7\. PLANILHA DE CÁLCULO ───────────────────────────────────────────  
INSERT INTO calculation\_sheets (id, client\_id, reference\_month,  
  tax\_rule\_version\_id, gross\_revenue, deductions, tax\_rate\_bps,  
  applied\_formula, status, calculated\_by) VALUES  
(  
  'calc-aaaa-alfa-0001-032025-0000',  
  'clie-aaaa-alfa-0001-00000000',  
  '2025-03-01',  
  'taxrule-simples-faixa2-2025-00',  
  10000000, 0, 730,  
  '{"regime":"SIMPLES\_NACIONAL","faixa":2,"aliquota\_bps":730,"aplicado\_em":"2025-03-14T14:30:00Z"}',  
  'draft',  
  'user-cont-fernanda-0003-00000'  
)  
ON CONFLICT (client\_id, reference\_month, tax\_rule\_version\_id) DO NOTHING;

\-- ── 8\. PERMISSÕES GRANULARES ─────────────────────────────────────────  
INSERT INTO document\_permissions  
  (user\_id, client\_id, category\_id, can\_view, can\_upload, can\_download, can\_delete, granted\_by)  
VALUES  
\-- Bruno: acesso FISCAL para Empresa Alfa (sem CALC.HONOR)  
(  
  'user-aux-bruno-000004-0000000',  
  'clie-aaaa-alfa-0001-00000000',  
  (SELECT id FROM document\_categories WHERE code \= 'FISCAL'),  
  true, true, true, false,  
  'user-lead-roberto-0002-000000'  
),  
\-- Bruno: BLOQUEADO em CALC.HONOR  
(  
  'user-aux-bruno-000004-0000000',  
  'clie-aaaa-alfa-0001-00000000',  
  (SELECT id FROM document\_categories WHERE code \= 'CALC.HONOR'),  
  false, false, false, false,  
  'user-lead-roberto-0002-000000'  
)  
ON CONFLICT (user\_id, client\_id, category\_id) DO NOTHING;

COMMIT;

\-- Verificação pós-seed:  
SELECT COUNT(\*) AS usuarios     FROM users;  
SELECT COUNT(\*) AS carteiras    FROM client\_portfolios;  
SELECT COUNT(\*) AS membros      FROM portfolio\_members;  
SELECT COUNT(\*) AS clientes     FROM clients;  
SELECT COUNT(\*) AS documentos   FROM documents;  
SELECT COUNT(\*) AS calculos     FROM calculation\_sheets;  
SELECT COUNT(\*) AS permissoes   FROM document\_permissions;  
\-- Esperado: 4 | 2 | 3 | 2 | 3 | 1 | 2

# **9\. Checklist de Testes e Segurança**

## **9.1 Checklist de Execução dos Testes**

|  | Teste | Usuário | Seção |
| ----- | :---- | :---- | :---- |
| ☐ | Executar seed\_dev.sql e verificar contagens esperadas (4|2|3|2|3|1|2) | DevOps | §8 |
| ☐ | Login com Carlos Admin → verificar JWT com role=admin | Carlos Admin | §2 |
| ☐ | Login com Roberto Lead → verificar role=contador \+ portfolio\_role=lead | Roberto Lead | §2 |
| ☐ | Login com Fernanda Contador → verificar acesso à Carteira B apenas | Fernanda | §3 |
| ☐ | Login com Bruno Auxiliar → verificar acesso FISCAL, bloqueio em CALC.HONOR | Bruno | §4 |
| ☐ | Verificar hash bcrypt com snippet TypeScript do §2.4 | Dev | §2.4 |
| ☐ | Carlos Admin lista clientes → vê Alfa E Tech Beta | Carlos Admin | §3.4 \#6 |
| ☐ | Roberto Lead lista clientes → vê apenas Empresa Alfa | Roberto Lead | §3.4 \#1 |
| ☐ | Fernanda lista clientes → vê apenas Tech Beta | Fernanda | §3.4 \#2 |
| ☐ | Fernanda GET /api/documents?client\_id=\<alfa\_id\> → HTTP 403 | Fernanda | §3.4 \#7 |
| ☐ | Upload guia\_fgts\_032025.pdf → validar extra\_metadata JSONB (código barras) | Roberto Lead | §5.A |
| ☐ | Upload nfe\_compra\_001.xml → validar chave\_acesso 44 chars | Fernanda | §5.B |
| ☐ | Upload cnd\_receita\_federal.pdf → validar validade ISO 8601 | Roberto Lead | §5.D |
| ☐ | Tentar upload com extra\_metadata inválido (código barras \< 44 chars) → HTTP 400 | Qualquer | §5.A |
| ☐ | Verificar cálculo: (10000000 × 730\) / 10000 \= 730000 centavos \= R$ 7.300,00 | Dev | §6.2 |
| ☐ | Bruno Auxiliar tenta aprovar planilha → HTTP 403 | Bruno Auxiliar | §6 |
| ☐ | Roberto Lead aprova planilha → HTTP 200 \+ status=approved | Roberto Lead | §6 |
| ☐ | Verificar imutabilidade: tentar editar gross\_revenue de planilha aprovada → erro | Dev | §6.3 (SDD v5) |
| ☐ | Carlos Admin gera presigned URL → verificar log DOWNLOAD em audit\_logs | Carlos Admin | §7.1 |
| ☐ | Testar TTL: acessar URL em T+0 (200), T+899s (200), T+901s (400) | Dev | §7.2 |
| ☐ | Fernanda tenta acessar presigned URL do FGTS da Alfa → HTTP 403 | Fernanda | §7.3 |
| ☐ | Verificar log de acesso negado em audit\_logs (blocked=true) | Admin | §7.3 |
| ☐ | Upload arquivo EICAR de teste → verificar status=virus\_detected | Dev | §7.5 |
| ☐ | Verificar que arquivo EICAR é removido do storage após scan | Dev | §7.5 |
| ☐ | Verificar cron de expiração: documento com due\_date passada → status=vencido | Dev (mock date) | SDD v5 §8.2 |

## **9.2 Regras de Segurança para o Ambiente de Testes**

| \# | Regra | Detalhamento |
| :---: | :---- | :---- |
| **1** | **Nunca commitar este arquivo** | Adicionar ao .gitignore: SDD\_Testes\_Cactos\_v1.docx e seed\_dev.sql |
| **2** | **Banco de dados separado por ambiente** | DATABASE\_URL\_DEV ≠ DATABASE\_URL\_PROD. Supabase: projeto separado para dev. |
| **3** | **Rotacionar senhas antes de staging** | As senhas CactosX@2025\! são para dev local apenas. Gerar novas para staging. |
| **4** | **Não usar UUIDs mockados em produção** | IDs como "user-admin-carlos-0001-000000" são legíveis apenas para debug. Produção usa gen\_random\_uuid(). |
| **5** | **EICAR test file apenas em dev** | O arquivo de teste de antivírus (EICAR) nunca deve ser enviado para o Supabase de produção. |
| **6** | **Logs de auditoria de teste** | Limpar audit\_logs do ambiente de dev periodicamente para não acumular dados de teste. |
| **7** | **Presigned URLs em teste** | As URLs geradas em dev apontam para o Supabase de dev. Nunca misturar projetos. |
| **8** | **Hash bcrypt em .env.test** | Se precisar das senhas no código de teste, usar variáveis de ambiente: process.env.TEST\_ADMIN\_PWD |

**SDD\_Testes\_Cactos\_v1 — Dados de Desenvolvimento & Segurança · Contabilidade Cactos**

"Testes bem documentados hoje evitam incidentes de segurança amanhã."

**⚠  AMBIENTE DE DESENVOLVIMENTO — NÃO USAR EM PRODUÇÃO**