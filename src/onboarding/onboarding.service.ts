/**
 * @since v11.0 — OnboardingService
 * Orchestrates the 4-step client onboarding wizard:
 *
 *   Step 1: Basic client data → creates Client + ClientConfiguration
 *   Step 2+3: A1 certificate upload → validates, encrypts, stores
 *   Step 4: Activate SEFAZ capture → creates CaptureJob for 90-day history
 *
 * Security rules (§7.1 SDD v11.0):
 *   - PFX buffer is NEVER written to disk — only in memory
 *   - Validated BEFORE encryption
 *   - pfxBuffer.fill(0) guaranteed in finally block
 *   - Only ciphertext Base64 persists in the database
 */
import { prisma }                   from '@/lib/db';
import { encryptPayload }            from '@/certificates/certificate.service';
import { logCertificateEvent }       from '@/certificates/certificate-events';
import { CertificateValidatorService, CertificateValidationResult }
  from './certificate-validator.service';
import z from 'zod';

// ─── Schemas ─────────────────────────────────────────────────────────────────

export const Step1Schema = z.object({
  cnpj:             z.string().min(14).max(18),
  nomeRazaoSocial:  z.string().min(2).max(255),
  nomeFantasia:     z.string().max(255).optional(),
  email:            z.string().email().optional(),
  telefone:         z.string().max(20).optional(),
  regimeTributario: z.enum(['SIMPLES_NACIONAL', 'NORMAL', 'MEI']).default('NORMAL'),
  ufPrincipal:      z.string().length(2).default('PE'),
});

const Step2Schema = z.object({
  clientId: z.string().uuid(),
  password: z.string().min(1, 'Senha do certificado é obrigatória'),
});

export const ActivateSchema = z.object({
  clientId: z.string().uuid(),
});

type Step1Input = z.infer<typeof Step1Schema>;
type Step2Input = z.infer<typeof Step2Schema>;

// ─── Result interfaces ────────────────────────────────────────────────────────

interface Step1Result {
  clientId:       string;
  onboardingStep: number;
}

interface Step2Result {
  certificateId:   string;
  onboardingStep:  number;
  expiryDate:      Date;
  commonName:      string;
  daysUntilExpiry: number;
  warnings:        string[];
}

interface ActivateResult {
  captureJobId:   string;
  onboardingStep: number;
  completedAt:    Date;
}

// ─── Service ─────────────────────────────────────────────────────────────────

export class OnboardingService {
  private readonly certValidator = new CertificateValidatorService();

  // ── Step 1: Client data ───────────────────────────────────────────────────

  /**
   * Creates Client and ClientConfiguration (step 1 of the wizard).
   * Advances onboarding to step 2.
   */
  async createClientStep1(
    input:  Step1Input,
    userId: string,
  ): Promise<Step1Result> {
    const validated = Step1Schema.parse(input);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { tenantId: true },
    });
    if (!user) throw new Error("Usuário responsável não encontrado");

    const client = await prisma.client.create({
      data: {
        cnpj:             validated.cnpj.replace(/\D/g, ''),
        nomeRazaoSocial:  validated.nomeRazaoSocial,
        nomeFantasia:     validated.nomeFantasia,
        email:            validated.email,
        telefone:         validated.telefone,
        responsibleUserId: userId,
        tenantId:         user.tenantId,
        configuration: {
          create: {
            regimeTributario: validated.regimeTributario,
            ufPrincipal:      validated.ufPrincipal,
            onboardingStep:   2,
          },
        },
      },
      select: { id: true },
    });

    return {
      clientId:       client.id,
      onboardingStep: 2,
    };
  }

  /**
   * Extracts metadata from an A1 certificate without storing it.
   * Used for "One-Click Onboarding" to pre-fill the registration form.
   */
  async extractCertificateData(
    pfxBuffer: Buffer,
    password:  string,
  ): Promise<CertificateValidationResult> {
    try {
      return this.certValidator.validate(pfxBuffer, password);
    } finally {
      // pfxBuffer.fill(0); // DON'T zero here if we need it for the next step?
      // Actually, for extraction, we can zero it because the frontend will send it again for step 2
      // OR we can keep it in session/temp storage, but Zero-Disk policy says RAM only.
      pfxBuffer.fill(0);
    }
  }

  // ── Step 2+3: Certificate upload & validation ─────────────────────────────


  /**
   * Validates and encrypts the A1 certificate.
   *
   * SECURITY: pfxBuffer.fill(0) is called in the finally block —
   * the buffer is zeroed from memory regardless of success or failure.
   */
  async uploadAndValidateCertificate(
    pfxBuffer: Buffer,
    input:     Step2Input,
    userId:    string,
  ): Promise<Step2Result> {
    const validated = Step2Schema.parse(input);
    let validationResult: CertificateValidationResult | null = null;

    try {
      // 1. Validate certificate in memory (never touches disk)
      validationResult = this.certValidator.validate(pfxBuffer, validated.password);

      // 2. Encrypt both buffer and password with AES-256-GCM (v10.0)
      const encryptedFile     = encryptPayload(pfxBuffer);
      const encryptedPassword = encryptPayload(validated.password);

      // 3. Upsert DigitalCertificate record
      const cert = await prisma.digitalCertificate.upsert({
        where:  { clientId: validated.clientId },
        create: {
          clientId:          validated.clientId,
          encryptedFile,
          encryptedPassword,
          expiryDate:        validationResult.expiryDate,
        },
        update: {
          encryptedFile,
          encryptedPassword,
          expiryDate: validationResult.expiryDate,
          notifiedAt: null, // reset expiry notification
        },
        select: { id: true },
      });

      // 4. Log certificate upload event
      await logCertificateEvent({
        certificateId: cert.id,
        clientId:      validated.clientId,
        action:        'CERTIFICATE_UPLOADED',
        performedBy:   userId,
        success:       true,
        details: {
          common_name:      validationResult.commonName,
          expiry_date:      validationResult.expiryDate.toISOString(),
          days_until_expiry: validationResult.daysUntilExpiry,
          engine_version:   '11.0.0',
        },
      });

      // 5. Advance onboarding to step 4 (validation passed = step 3 done)
      await prisma.clientConfiguration.update({
        where: { clientId: validated.clientId },
        data:  { onboardingStep: 4 },
      });

      return {
        certificateId:   cert.id,
        onboardingStep:  4,
        expiryDate:      validationResult.expiryDate,
        commonName:      validationResult.commonName,
        daysUntilExpiry: validationResult.daysUntilExpiry,
        warnings:        validationResult.warnings,
      };
    } finally {
      // CRITICAL: zero the buffer from memory regardless of outcome
      pfxBuffer.fill(0);
    }
  }

  /**
   * Completes the onboarding in one shot:
   * 1. Creates the Client
   * 2. Creates the ClientConfiguration
   * 3. Validates, Encrypts and Stores the DigitalCertificate
   *
   * This is used by the "One-Click Onboarding" flow.
   */
  async completeOnboarding(
    pfxBuffer: Buffer,
    input: {
      password:         string;
      cnpj:             string;
      nomeRazaoSocial:  string;
      nomeFantasia?:    string;
      email?:           string;
      telefone?:        string;
      regimeTributario: 'SIMPLES_NACIONAL' | 'NORMAL' | 'MEI';
      ufPrincipal:      string;
    },
    userId: string
  ): Promise<{ clientId: string; certificateId: string }> {
    try {
      // 1. Validate (and re-extract) to ensure everything is correct before persisting
      const validation = this.certValidator.validate(pfxBuffer, input.password);

      // Verify that the provided CNPJ matches the certificate (security check)
      if (validation.cnpj && validation.cnpj !== input.cnpj.replace(/\D/g, '')) {
        throw new Error('SECURITY: O CNPJ informado não coincide com o CNPJ do certificado.');
      }

      // 2. Encrypt
      const encryptedFile     = encryptPayload(pfxBuffer);
      const encryptedPassword = encryptPayload(input.password);

      // 3. Persist everything in a transaction
      const result = await prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { tenantId: true },
        });
        if (!user) throw new Error("Usuário responsável não encontrado");

        // Create Client
        const client = await tx.client.create({
          data: {
            cnpj:             input.cnpj.replace(/\D/g, ''),
            nomeRazaoSocial:  input.nomeRazaoSocial,
            nomeFantasia:     input.nomeFantasia,
            email:            input.email,
            telefone:         input.telefone,
            responsibleUserId: userId,
            tenantId:         user.tenantId,
          }
        });

        // Create Configuration (Step 4 = ready for activation)
        await tx.clientConfiguration.create({
          data: {
            clientId:         client.id,
            regimeTributario: input.regimeTributario,
            ufPrincipal:      input.ufPrincipal,
            onboardingStep:   4,
          }
        });

        // Create Digital Certificate
        const cert = await tx.digitalCertificate.create({
          data: {
            clientId:          client.id,
            encryptedFile,
            encryptedPassword,
            expiryDate:        validation.expiryDate,
          }
        });

        return { clientId: client.id, certificateId: cert.id };
      });

      // 4. Log event
      await logCertificateEvent({
        certificateId: result.certificateId,
        clientId:      result.clientId,
        action:        'CERTIFICATE_UPLOADED',
        performedBy:   userId,
        success:       true,
        details: {
          flow:             'ONE_CLICK_ONBOARDING',
          common_name:      validation.commonName,
          engine_version:   '11.0.0',
        },
      });

      return result;

    } finally {
      pfxBuffer.fill(0);
    }
  }

  // ── Step 4: Activate SEFAZ capture ───────────────────────────────────────


  /**
   * Activates automatic SEFAZ capture and creates an initial CaptureJob
   * to fetch the last 90 days of fiscal documents.
   */
  async activateAndRunHistoricalLoad(
    clientId: string,
    userId:   string,
  ): Promise<ActivateResult> {
    const validated = ActivateSchema.parse({ clientId });

    // Get the certificate record
    const cert = await prisma.digitalCertificate.findUniqueOrThrow({
      where:  { clientId: validated.clientId },
      select: { id: true },
    });

    const completedAt = new Date();

    // Activate automation and mark onboarding as complete in a transaction
    const [captureJob] = await prisma.$transaction([
      // Create initial CaptureJob (90-day historical load)
      prisma.captureJob.create({
        data: {
          clientId:      validated.clientId,
          certificateId: cert.id,
          status:        'pending',
          scheduledAt:   new Date(),
        },
        select: { id: true },
      }),
      // Update ClientConfiguration
      prisma.clientConfiguration.update({
        where: { clientId: validated.clientId },
        data: {
          autoCaptureSefaz:      true,
          onboardingStep:        5,
          onboardingCompletedAt: completedAt,
        },
      }),
    ]);

    // Log activation event
    await logCertificateEvent({
      certificateId: cert.id,
      clientId:      validated.clientId,
      action:        'AUTO_CAPTURE_ACTIVATED',
      performedBy:   userId,
      success:       true,
      details: {
        capture_job_id:   captureJob.id,
        historical_days:  90,
        activated_at:     completedAt.toISOString(),
      },
    });

    return {
      captureJobId:   captureJob.id,
      onboardingStep: 5,
      completedAt,
    };
  }
}
