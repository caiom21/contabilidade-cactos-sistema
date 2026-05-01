# CONTABILIDADE CACTOS — Plano de Implementação

## SDD v11.0 · Integração SEFAZ WebService · mTLS + Certificado A1 + CactosTaxEngine

| Campo | Valor |
| :---- | :---- |
| **Documento** | Plano de Implementação Técnica — SEFAZ mTLS |
| **Consolida** | SDD v6.0 (Parser) · v10.0 (Captura) · v11.0 (Motor PE) |
| **Stack** | Node.js 20 LTS · TypeScript 5 · Prisma · PostgreSQL · Next.js 15 |
| **Responsável** | Caio Miranda de Vasconcelos |
| **Data** | 2026 |

> *"Segurança não é uma camada — é a estrutura."*

---

## Índice

1. [Mapa de Dependências e Pré-requisitos](#1-mapa-de-dependências-e-pré-requisitos)
2. [Endpoints SEFAZ — Produção e Homologação](#2-endpoints-sefaz--produção-e-homologação)
3. [Arquitetura de Segurança — Certificado A1](#3-arquitetura-de-segurança--certificado-a1)
4. [Implementação: `CertificateService`](#4-implementação-certificateservice)
5. [Implementação: `SefazSoapBuilder`](#5-implementação-sefazsoapbuilder)
6. [Implementação: `SefazCaptureService`](#6-implementação-sefazcaptureservice)
7. [Implementação: `NsuTrackerService`](#7-implementação-nsutrackersservice)
8. [Pipeline Automático: Captura → Parser → Motor](#8-pipeline-automático-captura--parser--motor)
9. [Tratamento de Erros e Retry](#9-tratamento-de-erros-e-retry)
10. [Schema Prisma — Adições ao v11.0](#10-schema-prisma--adições-ao-v110)
11. [Variáveis de Ambiente](#11-variáveis-de-ambiente)
12. [Testes e Homologação](#12-testes-e-homologação)
13. [Checklist de Implementação](#13-checklist-de-implementação)

---

## 1. Mapa de Dependências e Pré-requisitos

### 1.1 Pacotes NPM necessários

```bash
# Certificado e criptografia
npm install node-forge        # Parsing do .pfx, extração de CN e validade
npm install node-gzip         # Descompressão dos pacotes docZip (base64+gzip)

# SOAP e XML
npm install fast-xml-parser   # Parser do envelope SOAP de retorno
npm install xmlbuilder2       # Construção dos envelopes SOAP de requisição

# Já existentes no projeto (confirmar versões):
# - @prisma/client  >= 5.0
# - next            >= 15.0
# - typescript      >= 5.0
```

> **Não instalar:** `soap`, `node-soap`, `axios-soap`. Usaremos `fetch` nativo do Node.js 20
> com `https.Agent` customizado para mTLS — menos surface de ataque, zero dependência extra.

### 1.2 Versão mínima do Node.js

Node.js **20 LTS** (mínimo). O `fetch` nativo com suporte a `dispatcher` via `undici` e o
`https.Agent` com `pfx/passphrase` são estáveis nesta versão.

### 1.3 Variável de ambiente obrigatória antes de qualquer código

```bash
# Gerar antes de escrever uma linha:
openssl rand -base64 48
# Copiar resultado para CERTIFICATE_MASTER_KEY no secret manager
```

---

## 2. Endpoints SEFAZ — Produção e Homologação

### 2.1 Tabela de endpoints por UF e ambiente

| UF | Ambiente | Serviço | Endpoint |
| :---- | :---- | :---- | :---- |
| **PE** | Produção | NFeDistribuicaoDFe | `https://nfe.sefaz.pe.gov.br/nfe-service/services/NFeDistribuicaoDFe` |
| **PE** | Homologação | NFeDistribuicaoDFe | `https://hom.nfe.sefaz.pe.gov.br/nfe-service/services/NFeDistribuicaoDFe` |
| **SVRS** | Produção | NFeDistribuicaoDFe | `https://www.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx` |
| **SVRS** | Homologação | NFeDistribuicaoDFe | `https://hom.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx` |
| **SVC-RS** | Produção | NFeDistribuicaoDFe | `https://nfe.sefazrs.rs.gov.br/ws/NfeDistribuicaoDFe/NfeDistribuicaoDFe.asmx` |

> **PE usa SVRS como contingência.** Conforme o Ato COTEPE 39/2012, Pernambuco
> está vinculado à **SVC-RS** (não SVC-AN) para contingência.

### 2.2 SOAPAction obrigatório

```
SOAPAction: "http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe/nfeDistDFeInteresse"
```

### 2.3 Constante de endpoints no código

```typescript
// src/sefaz/constants/endpoints.ts

export const SEFAZ_ENDPOINTS = {
  PE: {
    producao:    'https://nfe.sefaz.pe.gov.br/nfe-service/services/NFeDistribuicaoDFe',
    homologacao: 'https://hom.nfe.sefaz.pe.gov.br/nfe-service/services/NFeDistribuicaoDFe',
  },
  SVRS: {
    producao:    'https://www.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx',
    homologacao: 'https://hom.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx',
  },
  SVC_RS: {
    producao:    'https://nfe.sefazrs.rs.gov.br/ws/NfeDistribuicaoDFe/NfeDistribuicaoDFe.asmx',
    homologacao: 'https://hom.nfe.sefazrs.rs.gov.br/ws/NfeDistribuicaoDFe/NfeDistribuicaoDFe.asmx',
  },
} as const;

// UFs que dependem do SVRS nacional como autorizadora principal
export const SVRS_UFS = new Set([
  'AC','AL','AM','AP','CE','DF','ES','GO','MA','MS',
  'MT','PA','PB','PI','RJ','RN','RO','RR','RS','SC','SE','TO',
]);

// UFs vinculadas à SVC-RS como contingência (Ato COTEPE 39/2012)
export const SVC_RS_UFS = new Set([
  'AM','BA','CE','ES','GO','MA','MS','MT','PA','PE','PI','PR','RN',
]);

export const UF_CODIGO: Record<string, string> = {
  AC:'12', AL:'27', AM:'13', AP:'16', BA:'29', CE:'23', DF:'53',
  ES:'32', GO:'52', MA:'21', MG:'31', MS:'50', MT:'51', PA:'15',
  PB:'25', PE:'26', PI:'22', PR:'41', RJ:'33', RN:'24', RO:'11',
  RR:'14', RS:'43', SC:'42', SE:'28', SP:'35', TO:'17',
};

export const SOAP_ACTION =
  'http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe/nfeDistDFeInteresse';

export function resolveEndpoint(uf: string, ambiente: 'producao' | 'homologacao'): string {
  if (uf === 'PE') return SEFAZ_ENDPOINTS.PE[ambiente];
  if (SVRS_UFS.has(uf)) return SEFAZ_ENDPOINTS.SVRS[ambiente];
  return SEFAZ_ENDPOINTS.SVRS[ambiente]; // fallback nacional
}
```

---

## 3. Arquitetura de Segurança — Certificado A1

### 3.1 Modelo de segurança em camadas

```
┌─────────────────────────────────────────────────────────────────────┐
│                   MODELO DE SEGURANÇA — A1                           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  [Disco / Secret Manager]                                           │
│    CERTIFICATE_MASTER_KEY  ──────────────────────────────┐         │
│    (nunca entra no banco)                                │         │
│                                                          ▼         │
│  [PostgreSQL — digital_certificates]                             │
│    encrypted_file     → AES-256-GCM(pfxBuffer,    KEY, IV1)    │
│    encrypted_password → AES-256-GCM(pfxPassword,  KEY, IV2)    │
│    (IVs diferentes — IV1 ≠ IV2, gerados aleatoriamente)         │
│                                                                     │
│  [Node.js — Heap RAM apenas durante a requisição]                  │
│    decryptPayload(encrypted_file)     → pfxBuffer  (Buffer)       │
│    decryptToString(encrypted_password) → pfxPassword (string)     │
│                          │                                          │
│                          ▼                                          │
│    new https.Agent({ pfx: pfxBuffer, passphrase: pfxPassword })   │
│                          │                                          │
│                          ▼                                          │
│    fetch(sefazEndpoint, { agent })   ← mTLS handshake             │
│                          │                                          │
│                    [ finally ]                                      │
│    pfxBuffer.fill(0)  ← zeroização garantida                      │
│    pfxPassword = ''   ← limpa string da heap                      │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### 3.2 Regras invioláveis

| # | Regra | Consequência se violada |
| :---- | :---- | :---- |
| 1 | `pfxBuffer.fill(0)` em bloco `finally` — **sempre** | PFX fica na heap, risco de dump de memória |
| 2 | `CERTIFICATE_MASTER_KEY` **nunca** no banco | Toda criptografia se torna inútil |
| 3 | Nunca logar `pfxBuffer`, `pfxPassword` ou a chave | Exposição do certificado em logs |
| 4 | `rejectUnauthorized: true` no `https.Agent` | MITM entre Cactos e SEFAZ |
| 5 | `encryptedFile` e `encryptedPassword` com **IVs distintos** | Ataque de correlação entre os dois ciphertexts |
| 6 | Validar expiração do A1 **antes** de descriptografar | Evita tentativas com certificado expirado |
| 7 | `https.Agent` nunca reutilizado entre clientes diferentes | Vazamento de identidade entre tenants |

---

## 4. Implementação: `CertificateService`

```typescript
// src/certificates/certificate.service.ts

import crypto from 'node:crypto';
import forge  from 'node-forge';

// ── Constantes ─────────────────────────────────────────────────────
const ALGORITHM  = 'aes-256-gcm' as const;
const IV_LENGTH  = 16; // 128 bits
const TAG_LENGTH = 16; // GCM auth tag

// ── Derivação da chave mestra ──────────────────────────────────────

/**
 * Deriva a chave AES-256 da variável de ambiente CERTIFICATE_MASTER_KEY.
 * Usa SHA-256 para garantir exatamente 256 bits independente do comprimento.
 * A chave NUNCA é armazenada — derivada em memória a cada uso.
 */
function deriveMasterKey(): Buffer {
  const raw = process.env.CERTIFICATE_MASTER_KEY;
  if (!raw || raw.trim().length < 32) {
    throw new Error(
      '[CertificateService] CERTIFICATE_MASTER_KEY não definida ou muito curta ' +
      '(mínimo 32 caracteres). Configure via secret manager.'
    );
  }
  return crypto.createHash('sha256').update(raw.trim(), 'utf8').digest();
}

// ── Criptografia ───────────────────────────────────────────────────

/**
 * Criptografa um Buffer (.pfx) ou string (senha) com AES-256-GCM.
 * Formato serializado: Base64(IV[16] + AuthTag[16] + Ciphertext)
 * Cada chamada gera um IV aleatório diferente — garantindo que
 * encrypted_file e encrypted_password tenham IVs distintos.
 */
export function encryptPayload(plaintext: Buffer | string): string {
  const key      = deriveMasterKey();
  const iv       = crypto.randomBytes(IV_LENGTH);
  const cipher   = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  const input    = Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(plaintext, 'utf8');
  const encrypted = Buffer.concat([cipher.update(input), cipher.final()]);
  const authTag   = cipher.getAuthTag();

  // Limpar a chave derivada da memória imediatamente
  key.fill(0);

  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

/**
 * Descriptografa um payload produzido por encryptPayload().
 * O GCM auth tag garante integridade: qualquer adulteração no banco
 * lançará uma exceção antes de retornar dados.
 */
export function decryptPayload(encoded: string): Buffer {
  const key       = deriveMasterKey();
  const combined  = Buffer.from(encoded, 'base64');

  if (combined.length < IV_LENGTH + TAG_LENGTH + 1) {
    throw new Error('[CertificateService] Payload criptografado corrompido ou muito curto.');
  }

  const iv         = combined.subarray(0, IV_LENGTH);
  const authTag    = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = combined.subarray(IV_LENGTH + TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(authTag);

  const result = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

  // Limpar chave derivada imediatamente
  key.fill(0);

  return result;
}

export function decryptToString(encoded: string): string {
  const buf    = decryptPayload(encoded);
  const result = buf.toString('utf8');
  buf.fill(0); // Limpar buffer intermediário
  return result;
}

// ── Validação do Certificado ───────────────────────────────────────

export interface CertificateInfo {
  cn:            string;   // Common Name — ex: "EMPRESA LTDA:12345678000195"
  cnpj:          string;   // CNPJ extraído do CN (ICP-Brasil)
  expiryDate:    Date;
  daysRemaining: number;
  isExpired:     boolean;
  isWarning:     boolean;  // < 30 dias
  isCritical:    boolean;  // < 7 dias
  serialNumber:  string;
}

/**
 * Valida e extrai informações do certificado .pfx em memória.
 * NÃO persiste nada — usa apenas para validação e extração de metadados.
 */
export function inspectCertificate(pfxBuffer: Buffer, password: string): CertificateInfo {
  let p12: forge.pkcs12.Pkcs12Pfx;

  try {
    const p12Asn1 = forge.asn1.fromDer(pfxBuffer.toString('binary'));
    p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);
  } catch {
    throw new Error(
      '[CertificateService] Falha ao parsear o .pfx — senha incorreta ou arquivo corrompido.'
    );
  }

  const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
  const certBag  = certBags[forge.pki.oids.certBag]?.[0];

  if (!certBag?.cert) {
    throw new Error('[CertificateService] Nenhum certificado encontrado no arquivo .pfx.');
  }

  const cert      = certBag.cert;
  const cn        = cert.subject.getField('CN')?.value as string ?? '';
  const cnpj      = cn.split(':')[1]?.replace(/\D/g, '') ?? '';
  const expiry    = cert.validity.notAfter;
  const now       = new Date();
  const diffMs    = expiry.getTime() - now.getTime();
  const diffDays  = Math.floor(diffMs / 86_400_000);
  const serial    = cert.serialNumber;

  // Validar formato ICP-Brasil obrigatório: "NOME:CNPJ"
  if (!cn.includes(':') || cnpj.length < 14) {
    throw new Error(
      `[CertificateService] CN inválido para ICP-Brasil: "${cn}". ` +
      'Formato esperado: "RAZÃO SOCIAL:CNPJ"'
    );
  }

  return {
    cn,
    cnpj,
    expiryDate:    expiry,
    daysRemaining: diffDays,
    isExpired:     diffDays < 0,
    isWarning:     diffDays >= 0 && diffDays < 30,
    isCritical:    diffDays >= 0 && diffDays < 7,
    serialNumber:  serial,
  };
}
```

---

## 5. Implementação: `SefazSoapBuilder`

```typescript
// src/sefaz/soap/SefazSoapBuilder.ts

import { UF_CODIGO } from '../constants/endpoints';

export type TipoConsulta = 'por_nsu' | 'por_chave' | 'por_nsu_ultimo';

interface DistDFeParams {
  cnpj:      string;   // CNPJ do destinatário (sem formatação)
  uf:        string;   // UF do emitente do certificado
  nsuUltimo: string;   // último NSU processado (000000000000000 para busca inicial)
  ambiente:  1 | 2;    // 1=Produção, 2=Homologação
}

interface ConsChNFeParams {
  cnpj:    string;
  uf:      string;
  chave:   string;    // Chave de acesso de 44 dígitos
  ambiente: 1 | 2;
}

/**
 * Constrói os envelopes SOAP para o WebService NFeDistribuicaoDFe.
 * Baseado no leiaute MOC 7.0 — Visão Geral §5.
 */
export class SefazSoapBuilder {

  /**
   * Envelope para listagem de NF-es a partir do último NSU.
   * É o modo principal de operação periódica (cron job).
   */
  static buildDistDFe(params: DistDFeParams): string {
    const { cnpj, uf, nsuUltimo, ambiente } = params;
    const cUF    = UF_CODIGO[uf] ?? '26';
    const cnpjFmt = cnpj.replace(/\D/g, '').padStart(14, '0');
    const nsuFmt  = nsuUltimo.padStart(15, '0');

    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope
  xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"
  xmlns:nfe="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe">
  <soap12:Header/>
  <soap12:Body>
    <nfe:nfeDistDFeInteresse>
      <nfeDadosMsg>
        <distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
          <tpAmb>${ambiente}</tpAmb>
          <cUFAutor>${cUF}</cUFAutor>
          <CNPJ>${cnpjFmt}</CNPJ>
          <distNSU>
            <ultNSU>${nsuFmt}</ultNSU>
          </distNSU>
        </distDFeInt>
      </nfeDadosMsg>
    </nfe:nfeDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`;
  }

  /**
   * Envelope para download de um XML específico pela chave de acesso.
   * Usado após a listagem para obter o XML completo autorizado.
   */
  static buildConsChNFe(params: ConsChNFeParams): string {
    const { cnpj, uf, chave, ambiente } = params;
    const cUF     = UF_CODIGO[uf] ?? '26';
    const cnpjFmt = cnpj.replace(/\D/g, '').padStart(14, '0');

    if (chave.replace(/\D/g, '').length !== 44) {
      throw new Error(`[SefazSoapBuilder] Chave de acesso inválida: "${chave}" (esperado 44 dígitos)`);
    }

    return `<?xml version="1.0" encoding="UTF-8"?>
<soap12:Envelope
  xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"
  xmlns:nfe="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe">
  <soap12:Header/>
  <soap12:Body>
    <nfe:nfeDistDFeInteresse>
      <nfeDadosMsg>
        <distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
          <tpAmb>${ambiente}</tpAmb>
          <cUFAutor>${cUF}</cUFAutor>
          <CNPJ>${cnpjFmt}</CNPJ>
          <consChNFe>
            <chNFe>${chave.replace(/\D/g, '')}</chNFe>
          </consChNFe>
        </distDFeInt>
      </nfeDadosMsg>
    </nfe:nfeDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`;
  }
}
```

---

## 6. Implementação: `SefazCaptureService`

```typescript
// src/sefaz/SefazCaptureService.ts

import https        from 'node:https';
import zlib         from 'node:zlib';
import { promisify } from 'node:util';
import { XMLParser } from 'fast-xml-parser';
import { db }        from '@/lib/db';
import { decryptPayload, decryptToString, inspectCertificate } from '@/certificates/certificate.service';
import { SefazSoapBuilder }    from './soap/SefazSoapBuilder';
import { resolveEndpoint, SOAP_ACTION } from './constants/endpoints';
import { parseNFeXML }         from '@/xml-parser/parseNFeXML';       // v6.0
import { runCactosAudit }      from '@/audit/run-cactos-audit';        // v11.0
import { NsuTrackerService }   from './NsuTrackerService';
import { logCertificateEvent } from '@/certificates/certificate-events';

const gunzip = promisify(zlib.gunzip);

// ── Tipos ─────────────────────────────────────────────────────────
export interface CaptureResult {
  clientId:    string;
  downloaded:  number;
  skipped:     number;
  errors:      number;
  auditedAuto: number;
  lastNsu:     string;
  durationMs:  number;
}

interface SefazRetDoc {
  schema:  string;    // ex: "procNFe_v4.00"
  chNFe?:  string;    // chave de acesso (quando disponível no resumo)
  xmlGzip: string;    // base64 do XML comprimido em gzip
}

interface RetDistDFe {
  cStat:    string;   // "138" = documentos encontrados, "137" = sem documentos
  xMotivo:  string;
  ultNSU:   string;   // último NSU retornado pelo SEFAZ
  maxNSU:   string;   // NSU máximo disponível
  docs:     SefazRetDoc[];
}

// ── Constantes de status SEFAZ ─────────────────────────────────────
const SEFAZ_STATUS = {
  DOCUMENTOS_ENCONTRADOS: '138',
  SEM_DOCUMENTOS:         '137',
  SERVICO_PARALISO:       '108',
  SERVICO_EM_OPERACAO:    '107',
} as const;

// ── Serviço principal ──────────────────────────────────────────────

export class SefazCaptureService {
  private readonly xmlParser: XMLParser;
  private readonly ambiente: 1 | 2;

  constructor() {
    this.ambiente = (process.env.SEFAZ_AMBIENTE === '2') ? 2 : 1;

    this.xmlParser = new XMLParser({
      ignoreAttributes:    false,
      attributeNamePrefix: '@_',
      parseTagValue:       true,
      trimValues:          true,
      isArray: (tagName) => ['docZip', 'detEvento'].includes(tagName),
    });
  }

  /**
   * Ponto de entrada principal.
   * Executa o ciclo completo: captura → parse → auditoria.
   */
  async captureForClient(clientId: string): Promise<CaptureResult> {
    const startTime = Date.now();
    const result: CaptureResult = {
      clientId, downloaded: 0, skipped: 0,
      errors: 0, auditedAuto: 0, lastNsu: '0',
      durationMs: 0,
    };

    // ── 1. Carregar certificado do banco ──────────────────────────
    const cert = await db.digitalCertificate.findUniqueOrThrow({
      where: { clientId },
    });

    // ── 2. Validar expiração ANTES de descriptografar ─────────────
    if (cert.expiryDate < new Date()) {
      throw new Error(
        `[SefazCapture] Certificado A1 do cliente ${clientId} está EXPIRADO ` +
        `(venceu em ${cert.expiryDate.toISOString()}). ` +
        `Impossível capturar. Renovar o certificado no onboarding.`
      );
    }

    // ── 3. Carregar dados do cliente ──────────────────────────────
    const client = await db.client.findUniqueOrThrow({
      where:  { id: clientId },
      select: { cnpj: true, uf: true, name: true },
    });

    // ── 4. Descriptografar em memória ─────────────────────────────
    let pfxBuffer:   Buffer | null = null;
    let pfxPassword: string        = '';

    try {
      pfxBuffer   = decryptPayload(cert.encryptedFile);
      pfxPassword = decryptToString(cert.encryptedPassword);

      // Validar integridade do .pfx descriptografado
      const certInfo = inspectCertificate(pfxBuffer, pfxPassword);

      if (certInfo.isExpired) {
        throw new Error(`Certificado A1 expirado: ${certInfo.expiryDate.toISOString()}`);
      }

      await logCertificateEvent({
        certificateId: cert.id, clientId,
        action:  'SEFAZ_CAPTURE_STARTED',
        performedBy: 'SYSTEM',
        success: true,
        details: {
          cn:            certInfo.cn,
          daysRemaining: certInfo.daysRemaining,
          ambiente:      this.ambiente === 1 ? 'producao' : 'homologacao',
        },
      });

      // ── 5. Criar agente HTTPS com mTLS ────────────────────────
      // ATENÇÃO: Um agente por cliente — nunca reutilizar entre tenants
      const httpsAgent = new https.Agent({
        pfx:                pfxBuffer,
        passphrase:         pfxPassword,
        rejectUnauthorized: true,   // NUNCA false em produção
        timeout:            30_000, // 30s
      });

      // ── 6. Buscar NSU atual ────────────────────────────────────
      const nsuTracker  = new NsuTrackerService();
      const ultimoNsu   = await nsuTracker.getLastNsu(clientId);
      const endpoint    = resolveEndpoint(client.uf, this.ambiente === 1 ? 'producao' : 'homologacao');

      // ── 7. Loop de coleta (processa páginas até esgotar) ───────
      let nsuAtual = ultimoNsu;
      let continuar = true;

      while (continuar) {
        const soapBody = SefazSoapBuilder.buildDistDFe({
          cnpj:      client.cnpj,
          uf:        client.uf,
          nsuUltimo: nsuAtual,
          ambiente:  this.ambiente,
        });

        const retorno = await this.callSefazWebService(endpoint, soapBody, httpsAgent);

        if (retorno.cStat === SEFAZ_STATUS.SEM_DOCUMENTOS) {
          continuar = false;
          break;
        }

        if (retorno.cStat !== SEFAZ_STATUS.DOCUMENTOS_ENCONTRADOS) {
          throw new Error(
            `SEFAZ retornou status inesperado: ${retorno.cStat} — ${retorno.xMotivo}`
          );
        }

        // ── 8. Processar cada documento retornado ─────────────
        for (const doc of retorno.docs) {
          try {
            await this.processDocument(doc, clientId, result);
          } catch (docErr) {
            console.error('[SefazCapture] Erro ao processar documento:', docErr);
            result.errors++;
          }
        }

        // Atualizar NSU para a próxima página
        nsuAtual  = retorno.ultNSU;
        continuar = retorno.ultNSU !== retorno.maxNSU && retorno.docs.length > 0;

        // Persistir NSU após cada página para retomada segura
        await nsuTracker.updateLastNsu(clientId, retorno.ultNSU);
      }

      result.lastNsu = nsuAtual;

      await logCertificateEvent({
        certificateId: cert.id, clientId,
        action: 'SEFAZ_CAPTURE_COMPLETED',
        performedBy: 'SYSTEM', success: true,
        details: result,
      });

    } finally {
      // ── ZEROIZAÇÃO GARANTIDA — mesmo em exceção ───────────────
      if (pfxBuffer) {
        pfxBuffer.fill(0);
        pfxBuffer = null;
      }
      pfxPassword = '';
      // Forçar GC hint (não garante, mas ajuda)
      if (global.gc) global.gc();
    }

    result.durationMs = Date.now() - startTime;
    return result;
  }

  // ── Métodos privados ──────────────────────────────────────────────

  /**
   * Processa um único documento retornado pelo SEFAZ.
   * Detecta tipo (procNFe, resNFe, etc.) e age adequadamente.
   */
  private async processDocument(
    doc:      SefazRetDoc,
    clientId: string,
    result:   CaptureResult,
  ): Promise<void> {

    // Descomprimir o XML (base64 → gzip → XML string)
    const compressed = Buffer.from(doc.xmlGzip, 'base64');
    const xmlBuffer  = await gunzip(compressed);
    const xmlString  = xmlBuffer.toString('utf8');

    // Extrair chave de acesso do XML se não veio no resumo
    const chaveMatch = xmlString.match(/chNFe[^>]*>(\d{44})</);
    const chave      = doc.chNFe ?? chaveMatch?.[1];

    if (!chave || chave.replace(/\D/g, '').length !== 44) {
      console.warn('[SefazCapture] Documento sem chave de acesso válida, ignorando.');
      result.skipped++;
      return;
    }

    // Ignorar documentos já existentes (anti-duplicidade)
    const exists = await db.document.findUnique({
      where: { nfeAccessKey: chave.replace(/\D/g, '') },
      select: { id: true },
    });
    if (exists) { result.skipped++; return; }

    // Aceitar apenas XML de NF-e autorizada (procNFe) ou resumo (resNFe)
    const isNFeCompleta = doc.schema.startsWith('procNFe');
    const isResumo      = doc.schema.startsWith('resNFe');

    if (!isNFeCompleta && !isResumo) {
      // Evento, CT-e ou outro documento — ignorar por ora
      result.skipped++;
      return;
    }

    // Para resumos, buscar o XML completo
    const xmlFinal = isNFeCompleta
      ? xmlString
      : await this.downloadXmlCompleto(chave, clientId);

    if (!xmlFinal) { result.errors++; return; }

    // Criar documento no banco
    const document = await db.document.create({
      data: {
        clientId,
        nfeAccessKey:  chave.replace(/\D/g, ''),
        parseStatus:   'pending',
        auditStatus:   'pending',
        isReviewed:    false,
        sourceType:    'SEFAZ_CAPTURE',
        rawXml:        xmlFinal, // armazenar XML bruto para reprocessamento
      },
    });

    result.downloaded++;

    // Pipeline: Parser → Motor → Auditoria
    try {
      await parseNFeXML(xmlFinal, document.id, clientId);
      await runCactosAudit(document.id, clientId);
      result.auditedAuto++;
    } catch (pipelineErr) {
      console.error(
        `[SefazCapture] Pipeline falhou para ${chave}:`, pipelineErr
      );
      // Nota criada mas não auditada — status 'pending' para revisão manual
    }
  }

  /**
   * Executa a chamada HTTP SOAP ao WebService do SEFAZ com mTLS.
   */
  private async callSefazWebService(
    endpoint:   string,
    soapBody:   string,
    httpsAgent: https.Agent,
  ): Promise<RetDistDFe> {
    const controller = new AbortController();
    const timeout    = setTimeout(() => controller.abort(), 30_000);

    let responseText = '';

    try {
      const response = await fetch(endpoint, {
        method:  'POST',
        signal:  controller.signal,
        // @ts-expect-error — Node.js 20 fetch suporta agent via dispatcher
        dispatcher: new (await import('undici')).Agent({
          connect: {
            pfx:                (httpsAgent as unknown as { options: { pfx: Buffer } }).options.pfx,
            passphrase:         (httpsAgent as unknown as { options: { passphrase: string } }).options.passphrase,
            rejectUnauthorized: true,
          },
        }),
        headers: {
          'Content-Type': 'application/soap+xml;charset=UTF-8',
          'SOAPAction':   SOAP_ACTION,
          'User-Agent':   `Cactos/11.0 Node.js/${process.version}`,
        },
        body: soapBody,
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new SefazHttpError(
          `SEFAZ HTTP ${response.status}: ${body.slice(0, 500)}`,
          response.status,
        );
      }

      responseText = await response.text();

    } finally {
      clearTimeout(timeout);
    }

    return this.parseSoapResponse(responseText);
  }

  /**
   * Alternativa usando https.request diretamente (mais compatível com Node.js < 20.8).
   * Use se o dispatcher undici der problemas.
   */
  private async callSefazWebServiceLegacy(
    endpoint:   string,
    soapBody:   string,
    httpsAgent: https.Agent,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const url        = new URL(endpoint);
      const bodyBuffer = Buffer.from(soapBody, 'utf8');
      const timeout    = 30_000;

      const req = https.request({
        hostname: url.hostname,
        path:     url.pathname,
        port:     url.port || 443,
        method:   'POST',
        agent:    httpsAgent,
        timeout,
        headers: {
          'Content-Type':   'application/soap+xml;charset=UTF-8',
          'SOAPAction':     SOAP_ACTION,
          'Content-Length': bodyBuffer.length,
          'User-Agent':     `Cactos/11.0 Node.js/${process.version}`,
        },
      }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        res.on('error', reject);
      });

      req.on('error',   reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('SEFAZ timeout após 30s')); });
      req.write(bodyBuffer);
      req.end();
    });
  }

  /**
   * Faz o download do XML completo de uma NF-e pela chave de acesso.
   * Necessário para documentos recebidos como resumo (resNFe).
   */
  private async downloadXmlCompleto(
    chave:    string,
    clientId: string,
  ): Promise<string | null> {
    const cert = await db.digitalCertificate.findUniqueOrThrow({
      where: { clientId },
    });
    const client = await db.client.findUniqueOrThrow({
      where: { id: clientId }, select: { cnpj: true, uf: true },
    });

    let pfxBuffer: Buffer | null = null;
    let pfxPassword = '';

    try {
      pfxBuffer   = decryptPayload(cert.encryptedFile);
      pfxPassword = decryptToString(cert.encryptedPassword);

      const httpsAgent = new https.Agent({
        pfx: pfxBuffer, passphrase: pfxPassword, rejectUnauthorized: true,
      });

      const endpoint = resolveEndpoint(
        client.uf, this.ambiente === 1 ? 'producao' : 'homologacao'
      );
      const soapBody = SefazSoapBuilder.buildConsChNFe({
        cnpj: client.cnpj, uf: client.uf,
        chave, ambiente: this.ambiente,
      });

      const retorno = await this.callSefazWebService(endpoint, soapBody, httpsAgent);

      if (retorno.docs.length === 0) return null;

      const compressed = Buffer.from(retorno.docs[0].xmlGzip, 'base64');
      const xmlBuffer  = await gunzip(compressed);
      return xmlBuffer.toString('utf8');

    } finally {
      if (pfxBuffer) { pfxBuffer.fill(0); pfxBuffer = null; }
      pfxPassword = '';
    }
  }

  /**
   * Parseia o envelope SOAP de retorno do SEFAZ.
   * Extrai cStat, ultNSU, maxNSU e array de documentos.
   */
  private parseSoapResponse(xml: string): RetDistDFe {
    const parsed = this.xmlParser.parse(xml);

    const body = parsed?.['soap:Envelope']?.['soap:Body']
      ?? parsed?.['S:Envelope']?.['S:Body']
      ?? parsed?.['soapenv:Envelope']?.['soapenv:Body'];

    if (!body) {
      // Tentar parsear como fault SOAP
      if (xml.includes('soap:Fault') || xml.includes('S:Fault')) {
        const faultMatch = xml.match(/<faultstring[^>]*>([^<]+)</);
        throw new SefazSoapFaultError(faultMatch?.[1] ?? 'SOAP Fault desconhecido');
      }
      throw new Error('[SefazCapture] Envelope SOAP inválido na resposta do SEFAZ.');
    }

    // Navegar na estrutura retDistDFeInt (varia com namespace)
    const ret =
      body?.nfeDistDFeInteresseResponse?.nfeDistDFeInteresseResult?.retDistDFeInt
      ?? body?.retDistDFeInt;

    if (!ret) {
      throw new Error('[SefazCapture] retDistDFeInt não encontrado na resposta SOAP.');
    }

    const docs: SefazRetDoc[] = [];
    const rawDocs = Array.isArray(ret.loteDistDFeInt?.docZip)
      ? ret.loteDistDFeInt.docZip
      : ret.loteDistDFeInt?.docZip
        ? [ret.loteDistDFeInt.docZip]
        : [];

    for (const d of rawDocs) {
      const schema  = d['@_schema'] ?? d['@schema'] ?? '';
      const xmlGzip = typeof d === 'string' ? d : (d['#text'] ?? d._text ?? '');
      if (xmlGzip) {
        docs.push({ schema, xmlGzip });
      }
    }

    return {
      cStat:   String(ret.cStat ?? ''),
      xMotivo: String(ret.xMotivo ?? ''),
      ultNSU:  String(ret.ultNSU ?? '0').padStart(15, '0'),
      maxNSU:  String(ret.maxNSU ?? '0').padStart(15, '0'),
      docs,
    };
  }
}

// ── Erros customizados ─────────────────────────────────────────────

export class SefazHttpError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message); this.name = 'SefazHttpError';
  }
}

export class SefazSoapFaultError extends Error {
  constructor(message: string) {
    super(message); this.name = 'SefazSoapFaultError';
  }
}
```

---

## 7. Implementação: `NsuTrackerService`

O NSU (Número Sequencial Único) é o mecanismo delta do SEFAZ: ao persistir o último NSU
processado, o sistema baixa apenas documentos **novos** — evitando re-downloads e garantindo
eficiência.

```typescript
// src/sefaz/NsuTrackerService.ts

import { db } from '@/lib/db';

export class NsuTrackerService {

  /**
   * Retorna o último NSU processado para o cliente.
   * Retorna "000000000000000" (15 zeros) se nunca consultado — busca histórica completa.
   */
  async getLastNsu(clientId: string): Promise<string> {
    const config = await db.clientConfiguration.findUnique({
      where:  { clientId },
      select: { nsuLast: true },
    });
    return config?.nsuLast?.padStart(15, '0') ?? '000000000000000';
  }

  /**
   * Persiste o NSU mais recente após processamento bem-sucedido de uma página.
   * Chamado a cada "página" de resultados — não apenas ao final — para
   * garantir retomada segura em caso de falha no meio do lote.
   */
  async updateLastNsu(clientId: string, nsu: string): Promise<void> {
    await db.clientConfiguration.update({
      where: { clientId },
      data: {
        nsuLast:       nsu.padStart(15, '0'),
        lastCaptureAt: new Date(),
      },
    });
  }

  /**
   * Reseta o NSU para zero — reprocessa todo o histórico.
   * Usar apenas em casos de reprocessamento explícito pelo admin.
   */
  async resetNsu(clientId: string): Promise<void> {
    await db.clientConfiguration.update({
      where: { clientId },
      data:  { nsuLast: '000000000000000' },
    });
  }
}
```

---

## 8. Pipeline Automático: Captura → Parser → Motor

```
[Cron Job — SEFAZ_CAPTURE_CRON="0 */4 * * *"]
         │
         ▼
┌─────────────────────────────────────────────────────────────────┐
│  Para cada client com autoCaptureSefaz=true AND A1 válido:      │
│                                                                 │
│  SefazCaptureService.captureForClient(clientId)                │
│    │                                                           │
│    ├── decryptPayload()     ← AES-256-GCM em memória           │
│    ├── inspectCertificate() ← valida antes de usar             │
│    ├── https.Agent(pfx)     ← mTLS com o SEFAZ                │
│    │                                                           │
│    ├── [Loop por NSU]                                          │
│    │   buildDistDFe(nsuUltimo) → SOAP                         │
│    │   → retorna até 50 documentos por página                 │
│    │                                                           │
│    ├── [Para cada documento]                                   │
│    │   gunzip(base64) → XML string                            │
│    │   guard: nfeAccessKey duplicada? → skip                  │
│    │                                                           │
│    │   db.document.create({ sourceType:'SEFAZ_CAPTURE' })     │
│    │         │                                                 │
│    │         ▼                                                 │
│    │   parseNFeXML(xml, documentId, clientId)  [v6.0]         │
│    │   → extra_metadata populado (NCM, CST, vICMS...)         │
│    │         │                                                 │
│    │         ▼                                                 │
│    │   runCactosAudit(documentId, clientId)    [v11.0]        │
│    │   → TaxRuleRepository.resolveTaxRule(ncm) hierarquia     │
│    │   → PernambucoTaxEngine.calculate()                      │
│    │   → Δ = |ICMS_Engine - ICMS_XML|                        │
│    │   → divergencia > R$100 → needsContestation=true        │
│    │   → ICMS_XML > ICMS_Engine → recoveryOpportunity=true   │
│    │         │                                                 │
│    │         ▼                                                 │
│    │   db.document.update({ auditStatus, divergenceValue })   │
│    │                                                           │
│    ├── nsuTracker.updateLastNsu(clientId, ultNSU)             │
│    └── pfxBuffer.fill(0)  ← zeroização garantida (finally)   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
         │
         ▼
[AuditDashboard v2 — React Query 30s polling]
Contador vê: notas Divergentes 🟠 e Tese de Recuperação 🟣
```

### 8.1 Cron Job de captura

```typescript
// src/sefaz/jobs/sefaz-capture.job.ts

import { db }                 from '@/lib/db';
import { SefazCaptureService } from '../SefazCaptureService';
import { logAudit }            from '@/lib/audit';

const service = new SefazCaptureService();

export async function runSefazCaptureJob(): Promise<void> {
  console.info('[SefazCaptureJob] Iniciando ciclo de captura:', new Date().toISOString());

  // Buscar clientes com captura automática ativa e certificado válido
  const clients = await db.client.findMany({
    where: {
      configuration: {
        autoCaptureSefaz: true,
      },
      digitalCertificate: {
        expiryDate: { gt: new Date() },
      },
    },
    select: { id: true, name: true },
  });

  console.info(`[SefazCaptureJob] ${clients.length} cliente(s) elegíveis para captura.`);

  // Processar um cliente por vez — evitar sobrecarga de memória
  // (cada cliente descriptografa e zeroiza seu próprio buffer)
  for (const client of clients) {
    try {
      const result = await service.captureForClient(client.id);
      console.info(
        `[SefazCaptureJob] Cliente "${client.name}": ` +
        `${result.downloaded} baixadas, ${result.skipped} ignoradas, ` +
        `${result.auditedAuto} auditadas, ${result.errors} erros — ` +
        `${result.durationMs}ms`
      );

      await logAudit({
        action: 'SYSTEM_UPDATE',
        userId: 'SYSTEM',
        documentId: client.id,
        details: { event: 'SEFAZ_CAPTURE_JOB_COMPLETED', ...result },
      });

    } catch (err) {
      console.error(`[SefazCaptureJob] Erro no cliente "${client.name}":`, err);
      await logAudit({
        action: 'SYSTEM_ERROR',
        userId: 'SYSTEM',
        documentId: client.id,
        details: {
          event: 'SEFAZ_CAPTURE_JOB_FAILED',
          error: (err as Error).message,
        },
      });
    }
  }
}
```

---

## 9. Tratamento de Erros e Retry

### 9.1 Tabela de códigos de status SEFAZ

| cStat | xMotivo | Ação do sistema |
| :---- | :---- | :---- |
| `137` | Nenhum documento localizado | Nenhuma ação — NSU está em dia |
| `138` | Documentos localizados e recuperados | Processar documentos retornados |
| `107` | Serviço em Operação | Normal |
| `108` | Serviço Paralisado Momentaneamente | Aguardar e tentar em 30 min |
| `109` | Serviço Paralisado sem Previsão | Alertar admin — não tentar por 2h |
| `402` | Rejeição: Xml da área de dados inválido | Bug no SOAP builder — logar e alertar |
| `403` | Rejeição: CNPJ do destinatário inválido | Verificar cadastro do cliente |
| `656` | Rejeição: Consumidor já possui NSU válido | Avançar NSU — bug na lógica delta |

### 9.2 Estratégia de retry com backoff exponencial

```typescript
// src/lib/retry.ts

interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  shouldRetry: (error: unknown, attempt: number) => boolean;
}

export async function withRetry<T>(
  fn:      () => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= options.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;

      if (!options.shouldRetry(err, attempt) || attempt === options.maxAttempts) {
        break;
      }

      // Backoff exponencial: 2s, 4s, 8s...
      const delay = options.baseDelayMs * Math.pow(2, attempt - 1);
      console.warn(
        `[Retry] Tentativa ${attempt}/${options.maxAttempts} falhou. ` +
        `Aguardando ${delay}ms...`,
        (err as Error).message
      );
      await new Promise(r => setTimeout(r, delay));
    }
  }

  throw lastError;
}

// Uso no SefazCaptureService:
// await withRetry(
//   () => this.callSefazWebService(endpoint, body, agent),
//   {
//     maxAttempts: 3,
//     baseDelayMs: 2000,
//     shouldRetry: (err) => err instanceof SefazHttpError && err.statusCode >= 500,
//   }
// );
```

---

## 10. Schema Prisma — Adições ao v11.0

```prisma
// prisma/schema.prisma — Adições para suporte ao SefazCaptureService

// Adições ao model Document (já existente desde v6.0):
model Document {
  // ... todos os campos v6.0 → v11.0 ...

  // NOVO — armazenamento do XML bruto para reprocessamento
  rawXml         String?   @db.Text @map("raw_xml")
  // Permite reprocessar parseNFeXML e runCactosAudit sem re-consultar o SEFAZ

  @@map("documents")
}

// Adições ao model ClientConfiguration (v11.0):
model ClientConfiguration {
  // ... campos existentes ...

  // NOVO — tracking do NSU para captura delta eficiente
  nsuLast             String?   @db.VarChar(15) @map("nsu_last")
  // Formato: 15 dígitos com zeros à esquerda — ex: "000000005142380"
  // null = nunca consultou (buscará histórico completo na primeira execução)

  @@map("client_configurations")
}
```

```sql
-- migrations/036_add_raw_xml_to_documents.sql
ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS raw_xml TEXT;

-- migrations/037_add_nsu_last_to_client_configurations.sql
ALTER TABLE client_configurations
  ADD COLUMN IF NOT EXISTS nsu_last VARCHAR(15) DEFAULT NULL;

-- Índice para performance no cron job
CREATE INDEX IF NOT EXISTS idx_clients_auto_capture
  ON client_configurations (auto_capture_sefaz)
  WHERE auto_capture_sefaz = true;
```

---

## 11. Variáveis de Ambiente

```bash
# .env.example — Adições e correções v11.0

# ─────────────────────────────────────────────────────────
# CERTIFICADO DIGITAL A1
# ─────────────────────────────────────────────────────────

# Chave mestra de criptografia AES-256
# Gerar: openssl rand -base64 48
# NUNCA commitar o valor real. Usar secret manager em produção.
CERTIFICATE_MASTER_KEY=your_very_long_random_master_key_min_32_chars

# ─────────────────────────────────────────────────────────
# SEFAZ — WEBSERVICE
# ─────────────────────────────────────────────────────────

# 1 = Produção  |  2 = Homologação
SEFAZ_AMBIENTE=1

# Timeout das requisições SOAP em milissegundos (padrão: 30s)
SEFAZ_REQUEST_TIMEOUT_MS=30000

# Máximo de tentativas retry por requisição
SEFAZ_MAX_RETRIES=3

# ─────────────────────────────────────────────────────────
# CRON JOBS
# ─────────────────────────────────────────────────────────

# Captura automática SEFAZ (padrão: a cada 4 horas)
SEFAZ_CAPTURE_CRON="0 */4 * * *"

# Monitoramento de expiração de certificados (padrão: 08h00 diário)
CERTIFICATE_EXPIRY_CRON="0 8 * * *"

# Alertas de expiração em dias (vírgula-separado)
CERTIFICATE_EXPIRY_ALERT_DAYS="30,15,7"

# ─────────────────────────────────────────────────────────
# MOTOR DE CÁLCULO PROPRIETÁRIO (v11.0)
# ─────────────────────────────────────────────────────────

# Alíquota modal de PE em basis points (20,5% = 2050)
# Atualizar se o RICMS-PE mudar!
CACTOS_ALIQUOTA_MODAL_PE=2050

# Limiar de contestação em centavos (R$ 100,00 = 10000)
CONTESTATION_THRESHOLD_CENTAVOS=10000

# Limiar de recuperação em centavos (R$ 100,00 = 10000)
RECOVERY_THRESHOLD_CENTAVOS=10000

# ─────────────────────────────────────────────────────────
# REMOVIDAS (não incluir — foram descontinuadas)
# ─────────────────────────────────────────────────────────
# SYSTAX_BASE_URL     ← removido em v11.0
# SYSTAX_APP_KEY      ← removido em v11.0
# SYSTAX_ACCOUNT_KEY  ← removido em v11.0
```

---

## 12. Testes e Homologação

### 12.1 Ambiente de homologação SEFAZ

Para testes, definir `SEFAZ_AMBIENTE=2`. O SEFAZ-PE disponibiliza ambiente de homologação
em `hom.nfe.sefaz.pe.gov.br`. É necessário um certificado A1 de **homologação** (diferente do de
produção) — obtido junto a uma AC credenciada ICP-Brasil com perfil de homologação.

### 12.2 Casos de teste obrigatórios

```typescript
// src/sefaz/__tests__/SefazCaptureService.test.ts
// (usar mocks para não fazer requisições reais nos testes)

describe('SefazCaptureService', () => {

  describe('parseSoapResponse', () => {
    it('parseia retorno com 138 (documentos encontrados)', () => { /* ... */ });
    it('parseia retorno com 137 (sem documentos)', () => { /* ... */ });
    it('lança SefazSoapFaultError em soap:Fault', () => { /* ... */ });
    it('extrai ultNSU e maxNSU corretamente', () => { /* ... */ });
    it('parseia docZip com schema procNFe_v4.00', () => { /* ... */ });
  });

  describe('SefazSoapBuilder', () => {
    it('gera envelope distNSU com NSU zerado', () => {
      const xml = SefazSoapBuilder.buildDistDFe({
        cnpj: '12345678000195', uf: 'PE',
        nsuUltimo: '0', ambiente: 2,
      });
      expect(xml).toContain('<ultNSU>000000000000000</ultNSU>');
      expect(xml).toContain('<cUFAutor>26</cUFAutor>');
      expect(xml).toContain('<tpAmb>2</tpAmb>');
    });

    it('gera envelope consChNFe com chave de 44 dígitos', () => {
      const chave = '26251122345678000195550010000000015999999990';
      const xml = SefazSoapBuilder.buildConsChNFe({
        cnpj: '12345678000195', uf: 'PE', chave, ambiente: 2,
      });
      expect(xml).toContain(`<chNFe>${chave}</chNFe>`);
    });

    it('lança erro para chave com tamanho inválido', () => {
      expect(() => SefazSoapBuilder.buildConsChNFe({
        cnpj: '12345678000195', uf: 'PE',
        chave: '123', ambiente: 2,
      })).toThrow('44 dígitos');
    });
  });

  describe('CertificateService', () => {
    it('encryptPayload → decryptPayload é idempotente', () => {
      const original = Buffer.from('test payload');
      const encoded  = encryptPayload(original);
      const decoded  = decryptPayload(encoded);
      expect(decoded).toEqual(original);
    });

    it('encryptPayload gera IVs distintos em chamadas consecutivas', () => {
      const payload = 'senha123';
      const enc1 = encryptPayload(payload);
      const enc2 = encryptPayload(payload);
      expect(enc1).not.toBe(enc2); // IVs diferentes → ciphertexts diferentes
    });

    it('decryptPayload lança erro com payload adulterado', () => {
      const encoded  = encryptPayload('original');
      const tampered = encoded.slice(0, -4) + 'XXXX'; // corrompe os últimos bytes
      expect(() => decryptPayload(tampered)).toThrow();
    });
  });

  describe('NsuTrackerService', () => {
    it('retorna 15 zeros para cliente sem NSU registrado', async () => {
      // mock db
    });

    it('persiste NSU no formato padStart 15', async () => {
      // mock db
    });
  });
});
```

### 12.3 Checklist de validação no SEFAZ homologação

Antes do deploy em produção, validar manualmente:

- [ ] Autenticação mTLS aceita com certificado de homologação
- [ ] Requisição `distNSU` com NSU `000000000000000` retorna documentos históricos
- [ ] Requisição `consChNFe` com chave válida retorna XML completo
- [ ] NSU delta: segunda execução retorna 137 (sem novos documentos)
- [ ] `parseSoapResponse` parseia corretamente o envelope de retorno
- [ ] `gunzip` descomprime corretamente o `docZip`
- [ ] `pfxBuffer.fill(0)` é chamado mesmo em exceção SEFAZ

---

## 13. Checklist de Implementação

### 13.1 Pacotes e configuração

| | Tarefa | Seção |
| :---- | :---- | :---- |
| ☐ | `npm install node-forge node-gzip fast-xml-parser xmlbuilder2` | §1.1 |
| ☐ | Gerar `CERTIFICATE_MASTER_KEY` via `openssl rand -base64 48` e configurar no secret manager | §3 |
| ☐ | Definir `SEFAZ_AMBIENTE=2` para desenvolvimento/homologação | §11 |
| ☐ | Confirmar Node.js 20 LTS no ambiente de deploy | §1.2 |

### 13.2 Backend — Serviços

| | Tarefa | Seção |
| :---- | :---- | :---- |
| ☐ | Criar `src/sefaz/constants/endpoints.ts` com todos os endpoints e `UF_CODIGO` | §2.3 |
| ☐ | Criar/atualizar `src/certificates/certificate.service.ts` com `encryptPayload`, `decryptPayload`, `inspectCertificate` | §4 |
| ☐ | Criar `src/sefaz/soap/SefazSoapBuilder.ts` com `buildDistDFe` e `buildConsChNFe` | §5 |
| ☐ | Criar `src/sefaz/SefazCaptureService.ts` completo com mTLS, gunzip e pipeline | §6 |
| ☐ | Criar `src/sefaz/NsuTrackerService.ts` para tracking de delta NSU | §7 |
| ☐ | Criar `src/lib/retry.ts` com backoff exponencial | §9.2 |
| ☐ | Criar `src/sefaz/jobs/sefaz-capture.job.ts` para o cron | §8.1 |
| ☐ | Registrar o cron job no scheduler da aplicação (ex: node-cron, Upstash QStash) | §8.1 |

### 13.3 Database

| | Tarefa | Seção |
| :---- | :---- | :---- |
| ☐ | Executar migration 036 (coluna `raw_xml` em `documents`) | §10 |
| ☐ | Executar migration 037 (coluna `nsu_last` em `client_configurations`) | §10 |
| ☐ | Criar índice `idx_clients_auto_capture` | §10 |

### 13.4 Segurança

| | Tarefa | Seção |
| :---- | :---- | :---- |
| ☐ | Confirmar que `CERTIFICATE_MASTER_KEY` não aparece em nenhum log | §3.2 |
| ☐ | Confirmar `pfxBuffer.fill(0)` está no bloco `finally` — executar com exceção forçada | §3.2 |
| ☐ | Confirmar `rejectUnauthorized: true` no `https.Agent` | §3.2 |
| ☐ | Confirmar que IVs são distintos para `encryptedFile` e `encryptedPassword` | §3.2 |
| ☐ | Confirmar que `https.Agent` não é compartilhado entre clientes diferentes | §3.2 |
| ☐ | Revisar que `rawXml` no banco não expõe dados sensíveis sem controle de acesso | §10 |

### 13.5 Testes

| | Tarefa | Seção |
| :---- | :---- | :---- |
| ☐ | Testes unitários: `parseSoapResponse` com todos os cStat mapeados | §12.2 |
| ☐ | Testes unitários: `SefazSoapBuilder` para NSU e chave | §12.2 |
| ☐ | Testes unitários: `encryptPayload`/`decryptPayload` — idempotência e IVs distintos | §12.2 |
| ☐ | Testes unitários: `NsuTrackerService` | §12.2 |
| ☐ | Teste de integração: SEFAZ homologação com certificado real de homologação | §12.3 |
| ☐ | Teste de segurança: `pfxBuffer.fill(0)` chamado em exceção | §12.3 |
| ☐ | Teste E2E: captura → parseNFeXML → runCactosAudit → AuditDashboard v2 | §8 |

---

## Referências Normativas

| Documento | Relevância |
| :---- | :---- |
| MOC 7.0 — Visão Geral | WebService NFeDistribuicaoDFe, estrutura SOAP |
| MOC 7.0 — Anexo I (LEIAUTE NF-e) | Validação do XML retornado, campos obrigatórios |
| MOC 7.0 — Anexo III (Contingência NF-e) | Modalidades de emissão, `tpEmis`, SVC-AN/RS |
| MOC 7.0 — Anexo IV (Contingência NFC-e) | Diferenças NF-e modelo 55 vs NFC-e modelo 65 |
| MOC 7.0 — Anexo II (DANFE) | Código de barras CODE-128C, leiaute do DANFE |
| Ato COTEPE 39/2012 | Vinculação PE → SVC-RS (não SVC-AN) para contingência |
| IN RFB 2.119/2022 | Manifestação do Destinatário, obrigações legais |
| NT 2020.001 | Manifestação do Destinatário — WebService e layout |
| RICMS-PE Decreto 44.650/2017 | Base para o `CactosTaxEngine` (v11.0) |

---

*Plano de Implementação — SDD v11.0 · SEFAZ mTLS · Contabilidade Cactos*

*"Segurança não é uma camada — é a estrutura."*

---

## 14. Log de Implementação (Automated Check)
**Data:** 01 de Maio de 2026
**Ações realizadas:**
1. Instalação das dependências `node-gzip` e `xmlbuilder2`.
2. Atualização do `prisma/schema.prisma` (`rawXml`).
3. Sincronização do esquema de BD via `prisma db push`.
4. Criação do arquivo de configurações de endpoints: `src/sefaz/constants/endpoints.ts`.
5. Refatoração do `src/certificates/certificate.service.ts` para criptografia em memória com AES-256-GCM.
6. Implementação do gerador SOAP `src/sefaz/soap/SefazSoapBuilder.ts`.
7. Implementação do rastreador de NSU `src/sefaz/NsuTrackerService.ts`.
8. Implementação de retry exponencial em `src/lib/retry.ts`.
9. Criação do serviço central `src/sefaz/SefazCaptureService.ts` integrando captura mTLS, parse e auditoria.
10. Criação do cron job `src/sefaz/jobs/sefaz-capture.job.ts`.
11. Criação dos testes unitários em `src/sefaz/__tests__/SefazCaptureService.test.ts`.
**Status:** Concluído.
