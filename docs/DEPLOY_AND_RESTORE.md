# 🚀 Guia de Deploy e Restore (Cláusula 5.5 (v) + Cláusula 11.2 (iv))

Este documento constitui o **Guia de Deploy e Recuperação (Restore)** do Sistema **Cactos Contabilidade**, em conformidade estrita com as cláusulas regulatórias de governança operacional e resiliência de desastres de sistemas em produção. Destina-se a engenheiros e administradores de sistema responsáveis pela manutenção da infraestrutura e pela integridade dos serviços.

---

## 1. 💻 Instalação e Execução em Ambiente Local (Desenvolvimento)

Siga estes passos para clonar e rodar o projeto localmente para testes e depuração.

### Pré-requisitos
- **Node.js:** Versão `22.x` (Altamente recomendado) ou `18.17+` (Mínimo).
- **npm:** Versão `9.x` ou posterior.
- **Banco de Dados:** Uma instância PostgreSQL local ou acesso a um Sandbox de desenvolvimento no Supabase.
- **Certificado Digital A1:** Arquivo `.pfx` válido para testes locais das rotinas mTLS.

### Passos de Instalação

1. **Clonar o Repositório:**
   ```bash
   git clone https://github.com/caiom21/contabilidade-cactos-sistema.git
   cd contabilidade-cactos-sistema
   ```

2. **Instalar Dependências:**
   ```bash
   npm install
   ```

3. **Configuração de Variáveis de Ambiente:**
   Copie o modelo de ambiente:
   ```bash
   cp .env.example .env
   ```
   Abra o arquivo `.env` e configure as chaves essenciais:
   - `DATABASE_URL`: String de conexão direta com o PostgreSQL (Ex: `postgresql://postgres:senha@localhost:5432/cactos`).
   - `AUTH_SECRET`: Gere com `openssl rand -base64 32`.
   - `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Se usando Supabase Storage local).
   - `CERTIFICATE_MASTER_KEY`: Chave simétrica de no mínimo 32 caracteres (Ex: `12345678901234567890123456789012`).

4. **Sincronização de Banco de Dados:**
   Gere os bindings do cliente Prisma e aplique o esquema no banco de dados de desenvolvimento local:
   ```bash
   npx prisma generate
   npx prisma db push
   ```
   > [!WARNING]
   > Nunca utilize `npx prisma db push` em ambientes de homologação ou produção, pois isso pode acarretar em perda de dados existentes por alterações destrutivas sem rastreabilidade. Use apenas em desenvolvimento local.

5. **Iniciar Servidor de Desenvolvimento:**
   ```bash
   npm run dev
   ```
   Acesse a aplicação local em: `http://localhost:3000`.

---

## 2. 🏗️ Estratégia de Deploy em Produção (Netlify)

O sistema de deploy está integrado ao ciclo de vida do repositório no GitHub para máxima estabilidade e entrega contínua.

### A. Deploy Automático (CI/CD via Git Integration)
Ao configurar a Netlify para escutar o repositório GitHub, a esteira é disparada automaticamente:
1. Um commit ou merge é efetuado na branch de produção `main` ou na branch de staging `develop`.
2. A Netlify detecta o trigger e clona o repositório.
3. Roda o comando de build configurado no `netlify.toml`:
   ```bash
   npm run prisma:generate && npm run build
   ```
4. Em caso de sucesso na compilação, o deploy é promovido a ativo. Caso ocorra erro de build ou de tipos TypeScript, o deploy é cancelado e a versão anterior permanece no ar sem indisponibilidade (Zero Downtime).

### B. Deploy Manual via CLI
Caso seja necessário realizar um deploy emergencial sem passar pelo GitHub:

1. Autentique-se na Netlify CLI:
   ```bash
   npx netlify login
   ```
2. Realize o build de produção local:
   ```bash
   npm run prisma:generate
   npm run build
   ```
3. Execute o deploy especificando o diretório de publicação `.next` (produção):
   ```bash
   npx netlify deploy --prod --dir=.next
   ```

---

## 3. 🗃️ Gerenciamento de Migrações do Prisma em Produção

Para aplicar alterações de esquema estrutural e novas tabelas no banco de dados de produção de forma transacional e rastreável, utilize a esteira oficial de migrações do Prisma.

### Passos de Aplicação da Migração

1. **Criação da Migração (Local):**
   Ao alterar o arquivo `prisma/schema.prisma` localmente, gere os scripts de migração baseados em SQL:
   ```bash
   npx prisma migrate dev --name nome_da_migracao_em_snake_case
   ```
   Isso criará uma pasta datada contendo um arquivo `migration.sql` em `prisma/migrations/`.

2. **Aplicação em Produção (Deploy das Migrations):**
   Nas esteiras de CI/CD ou durante janelas de manutenção de produção, aplique as migrações pendentes utilizando o comando de deploy seguro:
   ```bash
   npx prisma migrate deploy
   ```
   > [!NOTE]
   > O comando `prisma migrate deploy` é idempotente, aplica as transações de forma estritamente sequencial, verifica a tabela de histórico interna `_prisma_migrations` e falha de forma segura em caso de erros SQL sem danificar dados não relacionados.

---

## 4. 💾 Estratégia de Backup do Banco de Dados (Supabase)

A retenção de dados e a integridade em casos de falhas catastróficas seguina as diretrizes do **Supabase**.

### A. Backups Automáticos Diários (Dashboard Supabase)
1. Acesse o painel administrativo do **Supabase** -> selecione o projeto de produção.
2. Navegue até a aba **Database** -> **Backups**.
3. Verifique o status das rotinas de backup diário:
   - **Plano Pro/Enterprise:** Garante backup automatizado diário com retenção móvel mínima de **7 a 30 dias**.
   - **Restauração Rápida:** É possível restaurar qualquer backup diário a partir da interface web do Supabase com um clique.

### B. Backup Manual e Exportação de Dump (CLI)
Para gerar uma cópia física fria das tabelas antes de manutenções de alto risco:

```bash
# Exportar estrutura e dados do banco para um arquivo SQL
supabase db dump --db-url "postgresql://postgres:senha@db.supabase.com:5432/postgres" -f backup_producao_$(date +%F).sql
```
*Guarde este arquivo em armazenamento frio seguro e criptografado de acesso restrito.*

---

## 5. 🚨 Checklist de Recuperação de Desastres (Sistema Caído)

Se o sistema apresentar erros `500` generalizados, indisponibilidade ou instabilidade de rede, siga este checklist técnico ordenado para reestabelecer o funcionamento dos serviços.

```mermaid
graph TD
    A["Sistema Caído / Alertas de Erro"] --> B["1. Checar status da CDN & Netlify"]
    B --> C{"Netlify OK?"}
    C -- Não -- D["Verificar logs de Build e Function no painel Netlify"]
    C -- Sim -- E["2. Checar status da API & Supabase DB"]
    E --> F{"Postgres OK?"}
    F -- Não -- G["Verificar cota de conexões e habilitar backups do DB"]
    F -- Sim -- H["3. Checar status das Filas & Workers"]
    H --> I{"pg-boss Drenando?"}
    I -- Não -- J["Reiniciar Worker Route e limpar travamentos da fila"]
    I -- Sim -- K["Serviços Restabelecidos"]
```

### 1. Verificar Status da Hospedagem (Netlify)
- Acesse `https://status.netlify.com/` para descartar instabilidades da infraestrutura global da Netlify.
- Acesse o painel da Netlify da aplicação Cactos -> **Function Logs** e verifique os logs de execução em tempo real em busca de erros de estouro de memória, estouro de tempo limite (timeouts) ou variáveis de ambiente ausentes.

### 2. Verificar Status do Banco de Dados e Conexões (Supabase)
- Acesse `https://status.supabase.com/` para checar instabilidades no cluster AWS/Supabase.
- Verifique o uso de conexões ativas. O pool PgBouncer pode ter estourado o limite em picos de requisições. Se necessário, termine conexões órfãs ou reinicie a instância pelo painel administrativo do Supabase.
- Acesse **Database -> Logs** no Supabase para buscar queries SQL lentas, erros de falta de memória (OOM) ou problemas de integridade.

### 3. Verificar Saúde das Filas de Background (`pg-boss`)
- Execute uma chamada autorizada ao endpoint de diagnóstico de fila:
  - GET `/api/workers/sefaz-sync` (injetando o header `x-worker-secret`) para verificar o número de tarefas pendentes e falhas na fila do coletor diário da SEFAZ.
  - GET `/api/workers/conference-report` para verificar o status de geração dos relatórios de conferência.
- Se houver travamentos ou trabalhos expirados, as tarefas serão automaticamente re-tentadas respeitando o backoff e limites configurados (limite de 3 tentativas por job).

---

## 6. 🔄 Renovação de Certificados Digitais A1 Vencidos

Os certificados digitais A1 expiram após **12 meses**. O sistema possui um pipeline preventivo para alertar e facilitar a substituição segura.

### A. Alertas Preventivos Automáticos
- O cron de checagem (`CERTIFICATE_EXPIRY_CRON`) roda diariamente às 08:00.
- Compara a data atual com a validade do certificado descriptografado em memória.
- Se o prazo for menor ou igual aos dias configurados em `CERTIFICATE_EXPIRY_ALERT_DAYS` (ex: `30`, `15` ou `7` dias antes de expirar), o sistema dispara notificações por e-mail aos gerentes de conta associados e cria um alerta visual de alta prioridade na UI do painel.

### B. Procedimento de Rotação e Renovação (Passo-a-Passo)
Quando um novo certificado `.pfx` for emitido pelo cliente junto a uma Autoridade Certificadora credenciada à ICP-Brasil:

1. **Acesso Administrativo:** O Gerente do Portfolio ou Administrador com permissões adequadas de RBAC acessa a página de configurações do cliente.
2. **Substituição Segura:**
   - Clica no botão **Renovar Certificado Digital**.
   - Realiza o upload do novo arquivo `.pfx`.
   - Insere a respectiva senha do certificado.
3. **Criptografia e Persistência Volátil:** Ao submeter o formulário, a camada de serviço valida a integridade do arquivo PFX em memória, extrai suas datas de validade e o criptografa em **AES-256-GCM** utilizando a chave secreta `CERTIFICATE_MASTER_KEY`.
4. **Substituição no Banco:** O novo registro sobrescreve o certificado expirado na tabela `DigitalCertificate` de forma segura.
5. **Automação Sincronizada:** Os próximos disparos diários de captura (00:00 UTC) passarão a utilizar de forma imediata o novo certificado renovado, restabelecendo a captura sem interrupções.
