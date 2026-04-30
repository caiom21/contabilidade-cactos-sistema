"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { CactusIcon } from "@/components/shared/CactusIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginSchema, type LoginInput } from "@/lib/validators/auth";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mfaRequired, setMfaRequired] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(data: LoginInput) {
    setError(null);
    const result = (await signIn("credentials", {
      ...data,
      redirect: false,
    })) as any;

    if (result?.error === "MFA_REQUIRED" || result?.error === "ADMIN_MFA_REQUIRED") {
      setMfaRequired(true);
      setError("Código MFA obrigatório para esta conta.");
      return;
    }

    if (result?.error === "MFA_NOT_CONFIGURED") {
      setError("MFA não configurado. Entre em contato com o suporte.");
      return;
    }

    if (result?.error === "INVALID_TOTP_CODE") {
      setError("Código MFA inválido ou expirado. Verifique o horário do seu dispositivo.");
      return;
    }

    if (result?.error) {
      setError(`Erro: ${result.error === "CredentialsSignin" ? "E-mail ou senha inválidos" : result.error}`);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-8">
        {/* Brand */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-accent shadow-lg shadow-accent/30 animate-[glow_2s_ease-in-out_infinite]">
            <CactusIcon className="w-8 h-8 text-[#1A1A1A]" aria-hidden="true" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight">Cactos Contabilidade</h1>
            <p className="text-sm text-muted-foreground mt-1">Sistema de Gestão Documental</p>
          </div>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-border bg-card p-8 shadow-md">
          <h2 className="text-xl font-semibold mb-1">Bem-vindo de volta</h2>
          <p className="text-sm text-muted-foreground mb-6">Acesse sua conta para continuar</p>

          {error && (
            <div
              className="mb-4 px-4 py-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-sm"
              role="alert"
              aria-live="assertive"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="usuario@cactos.com.br"
                className="mt-1.5"
                aria-invalid={!!errors.email}
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-destructive mt-1" role="alert">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Senha</Label>
                <Link
                  href="/login/recuperar-senha"
                  className="text-xs text-muted-foreground hover:text-accent transition-colors"
                >
                  Esqueceu?
                </Link>
              </div>
              <div className="relative mt-1.5">
                <Input
                  id="login-password"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  className="pr-10"
                  aria-invalid={!!errors.password}
                  {...register("password")}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPass ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </Button>
              </div>
              {errors.password && (
                <p className="text-xs text-destructive mt-1" role="alert">{errors.password.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="login-totp">Código MFA (Obrigatório para Admins)</Label>
              <Input
                id="login-totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                className="mt-1.5 font-mono tracking-widest border-accent/20 focus:border-accent"
                {...register("totpCode")}
              />
              <p className="text-[10px] text-muted-foreground">Insira o código de 6 dígitos do seu aplicativo autenticador.</p>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              variant="neon"
              className="w-full h-11"
              id="login-submit-btn"
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" /> Entrando...</>
              ) : (
                "ENTRAR"
              )}
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Conta bloqueada após 5 tentativas incorretas.
        </p>
      </div>
    </main>
  );
}
