import { NextAuthConfig, CredentialsSignin } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { verifyPassword } from "@/lib/auth/password";
import { loginSchema } from "@/lib/validators/auth";
import { UserRole } from "@prisma/client";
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
        // Validar entrada com Zod
        const validated = loginSchema.safeParse(credentials);
        if (!validated.success) return null;

        const { email, password, totpCode } = validated.data;

        // Buscar usuário usando static import
        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
        });

        if (!user || !user.isActive) throw new CustomAuthError("CredentialsSignin");

        // Verificar senha com suporte a Argon2 e Bcrypt (fallback)
        const { valid, needsRehash } = await verifyPassword(user.passwordHash, password);
        if (!valid) throw new CustomAuthError("CredentialsSignin");

        // Re-hash automático para o novo padrão Argon2id, se necessário
        if (needsRehash) {
          const { hashPassword } = await import("@/lib/auth/password");
          const newHash = await hashPassword(password);
          await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: newHash },
          });
          console.log(`[AUTH] Senha do usuário ${user.id} migrada para Argon2id.`);
        }

        // MFA é OBRIGATÓRIO
        if (!user.mfaEnabled || !user.mfaSecret) {
          throw new CustomAuthError("MFA_NOT_CONFIGURED");
        }

        if (!totpCode) {
          throw new CustomAuthError("MFA_REQUIRED");
        }

        const validTotp = verifyTOTP(user.mfaSecret, totpCode);
        
        if (!validTotp) {
          throw new CustomAuthError("INVALID_TOTP_CODE");
        }

        // Atualizar último login (Não-crítico, não deve bloquear o login)
        try {
          await prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
          });
        } catch (e) {
          console.error("[AUTH] Falha ao atualizar lastLoginAt:", e);
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          mfaEnabled: user.mfaEnabled,
        };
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
        session.user.role = token.role as UserRole;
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
