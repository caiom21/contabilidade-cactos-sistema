import { NextAuthConfig } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { verifyPassword } from "@/lib/auth/password";
// Removed top-level prisma import to avoid build-time initialization issues
import { loginSchema } from "@/lib/validators/auth";
import { Role } from "@prisma/client";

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

        // Buscar usuário (Lazy import to avoid build errors)
        const { prisma } = await import("@/lib/db");
        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
        });

        if (!user || !user.isActive) return null;

        // Verificar senha com Argon2id
        const validPassword = await verifyPassword(user.passwordHash, password);
        if (!validPassword) return null;

        // MFA é OBRIGATÓRIO para todos os usuários v6.0 (TDAID Ciclo 3)
        if (!user.mfaEnabled || !user.mfaSecret) {
          throw new Error("MFA_NOT_CONFIGURED");
        }

        if (!totpCode) {
          throw new Error("MFA_REQUIRED");
        }

        const { verifyTOTP } = await import("@/lib/auth/mfa");
        const validTotp = verifyTOTP(user.mfaSecret, totpCode);
        
        if (!validTotp) {
          throw new Error("INVALID_TOTP_CODE");
        }

        // Atualizar último login
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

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
        session.user.role = token.role as Role;
        session.user.mfaEnabled = token.mfaEnabled as boolean;
      }
      return session;
    },
  },

  events: {
    async signIn({ user, isNewUser }) {
      // Log de auditoria usando Hashing Encadeado
      if (user?.id) {
        const { createAuditLog } = await import("@/lib/db/audit");
        await createAuditLog({
          userId: user.id,
          action: "LOGIN",
          resource: "AUTH",
          details: { isNewUser },
        });
      }
    },
  },
};
