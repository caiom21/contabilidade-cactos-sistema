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
