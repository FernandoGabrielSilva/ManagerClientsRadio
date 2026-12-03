"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Radio } from "lucide-react";
import { loginSchema } from "@/lib/validators";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { z } from "zod";

type FormValues = z.infer<typeof loginSchema>;

export function LoginForm({
  linkEmail,
  reason,
  authError,
}: {
  linkEmail?: string;
  reason?: string;
  authError?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(
    authError ? "Não foi possível entrar com Google. Tente novamente." : null,
  );
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: linkEmail ?? "", password: "" },
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    try {
      const res = await signIn("credentials", {
        email: values.email.trim(),
        password: values.password,
        redirect: false,
      });
      if (res?.error) {
        setError(
          "Email ou senha incorretos. Se sua conta foi criada com Google, use o botão “Continuar com Google”.",
        );
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Não foi possível entrar agora. Tente novamente.");
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="items-center gap-3 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Radio className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Raysse Manager
          </p>
          <CardTitle className="text-xl">Entrar na sua conta</CardTitle>
          <CardDescription>Gerencie clientes, contratos e lembretes.</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {linkEmail && reason === "google" && (
          <div className="rounded-lg border bg-muted/40 p-3 text-sm" role="status">
            A conta <span className="font-medium">{linkEmail}</span> já existe com Google. Entre com
            Google para vincular e acessar a mesma conta.
          </div>
        )}
        {linkEmail && reason === "password" && (
          <div className="rounded-lg border bg-muted/40 p-3 text-sm" role="status">
            A conta <span className="font-medium">{linkEmail}</span> já existe. Faça login com e-mail
            e senha; depois você pode conectar o Google em Configurações.
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() =>
            signIn("google", { callbackUrl: "/dashboard" }, { prompt: "select_account", max_age: 0 })
          }
        >
          Continuar com Google
        </Button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-card px-2 text-muted-foreground">ou entre com email e senha</span>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              autoFocus
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
            />
            {errors.email && (
              <p id="email-error" role="alert" className="text-sm text-destructive">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className="pr-10"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "password-error" : undefined}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.password && (
              <p id="password-error" role="alert" className="text-sm text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          {error && (
            <p
              id="login-error"
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Entrando..." : "Entrar"}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Não tem conta?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Criar conta
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
