import { NextAuthConfig, CredentialsSignin } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { verifyPassword } from "@/lib/auth/password";
import { loginSchema } from "@/lib/validators/auth";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/db/index";
import { verifyTOTP } from "@/lib/auth/mfa";

class CustomAuthError extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

export const authConfig: NextAuthConfig = {
  secret: process.env.AUTH_SECRET || "default_local_secret_cactos_2024_auth_js_bypass_netlify_bugs_9999",
  trustHost: true,
  providers: [
    CredentialsProvider({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        totpCode: { label: "TOTP Code", type: "text", optional: true },
      },
      async authorize(credentials) {
        try {
          console.log("[AUTH] Iniciando authorize para:", credentials?.email);

          // Validar entrada com Zod
          const validated = loginSchema.safeParse(credentials);
          if (!validated.success) {
            console.warn("[AUTH] Validação Zod falhou:", validated.error.format());
            return null;
          }

          const { email, password, totpCode } = validated.data;

          // Garantir instância do Prisma (específico para serverless)
          const { prisma: db } = await import("@/lib/db/index");
          
          // Buscar usuário
          const user = await db.user.findUnique({
            where: { email: email.toLowerCase() },
          });

          if (!user) {
            console.warn("[AUTH] Usuário não encontrado:", email);
            throw new CustomAuthError("CredentialsSignin");
          }

          if (!user.isActive) {
            console.warn("[AUTH] Usuário inativo:", email);
            throw new CustomAuthError("CredentialsSignin");
          }

          // Verificar senha
          const { valid, needsRehash } = await verifyPassword(user.passwordHash, password);
          if (!valid) {
            console.warn("[AUTH] Senha inválida para:", email);
            throw new CustomAuthError("CredentialsSignin");
          }

          // Re-hash automático (Não-crítico)
          if (needsRehash) {
            try {
              const { hashPassword } = await import("@/lib/auth/password");
              const newHash = await hashPassword(password);
              await prisma.user.update({
                where: { id: user.id },
                data: { passwordHash: newHash },
              });
              console.log(`[AUTH] Senha do usuário ${user.id} migrada.`);
            } catch (rehashError) {
              console.error("[AUTH] Falha no re-hash (não-fatal):", rehashError);
            }
          }

          // MFA é OBRIGATÓRIO
          if (!user.mfaEnabled || !user.mfaSecret) {
            console.warn("[AUTH] MFA não configurado para:", email);
            throw new CustomAuthError("MFA_NOT_CONFIGURED");
          }

          if (!totpCode) {
            console.warn("[AUTH] Código MFA ausente para:", email);
            throw new CustomAuthError("MFA_REQUIRED");
          }

          const validTotp = verifyTOTP(user.mfaSecret, totpCode);
          
          if (!validTotp) {
            console.warn("[AUTH] Código MFA inválido para:", email);
            throw new CustomAuthError("INVALID_TOTP_CODE");
          }

          // Atualizar último login (Não-crítico)
          try {
            await prisma.user.update({
              where: { id: user.id },
              data: { lastLoginAt: new Date() },
            });
          } catch (e) {
            console.error("[AUTH] Falha ao atualizar lastLoginAt:", e);
          }

          console.log("[AUTH] Login bem-sucedido para:", email);
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            tenantId: user.tenantId,
            mfaEnabled: user.mfaEnabled,
          };
        } catch (error) {
          if (error instanceof CustomAuthError || (error as any).code) {
            throw error;
          }
          console.error("[AUTH_CRITICAL_ERROR]", error);
          // Retornar null em caso de erro desconhecido para evitar "Configuration" error
          return null; 
        }
      },
    }),
  ],
  
  session: {
    strategy: "jwt",
    maxAge: 60 * 60, // 1 hora
  },

  jwt: {
    maxAge: 60 * 60,
  },

  pages: {
    signIn: "/login",
    error: "/login/error",
  },

  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.tenantId = user.tenantId;
        token.mfaEnabled = user.mfaEnabled;
      }

      // Permitir atualização de sessão
      if (trigger === "update" && session) {
        token = { ...token, ...session };
      }

      return token;
    },

    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        session.user.tenantId = token.tenantId as string;
        session.user.mfaEnabled = token.mfaEnabled as boolean;
      }
      return session;
    },
  },

  events: {
    async signIn({ user, isNewUser }) {
      // Log de auditoria usando Hashing Encadeado (Envolvido em try/catch para resiliência)
      try {
        if (user?.id) {
          const { createAuditLog } = await import("@/lib/db/audit");
          await createAuditLog({
            userId: user.id,
            action: "LOGIN",
            resource: "AUTH",
            details: { isNewUser },
          });
        }
      } catch (e) {
        console.error("[AUTH] Erro ao registrar log de auditoria de login:", e);
      }
    },
  },
};
