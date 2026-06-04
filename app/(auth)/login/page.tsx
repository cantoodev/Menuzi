"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";

function LoginContent() {
  const supabase = createClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirectTo = searchParams.get("redirectTo") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();

    if (!email.trim() || !password.trim()) {
      toast.warning("Informe seu e-mail e senha.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      toast.error("E-mail ou senha inválidos.");
      setLoading(false);
      return;
    }

    toast.success("Login realizado com sucesso!");

    router.replace(redirectTo);
    router.refresh();
  }

  return (
    <AuthShell
      title="Acesse sua conta"
      description="Entre no painel do Menuzi para acompanhar vendas, mesas, comandas, cardápio, delivery e gestão da sua loja."
      sideTitle="Sua operação mais organizada em poucos cliques."
      sideDescription="Acesse o painel e continue gerenciando atendimento, pedidos, caixa, estoque, clientes e relatórios em uma experiência moderna e simples."
      footerText="Ainda não possui uma conta?"
      footerLinkText="Criar conta grátis"
      footerLinkHref="/cadastro"
    >
      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <label className="mb-2 block text-sm font-medium text-neutral-700">
            E-mail
          </label>

          <input
            type="email"
            placeholder="Digite seu e-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 w-full rounded-2xl border border-neutral-200 bg-white px-4 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-neutral-700">
            Senha
          </label>

          <div className="flex h-12 items-center rounded-2xl border border-neutral-200 bg-white px-4 transition focus-within:border-orange-500 focus-within:ring-4 focus-within:ring-orange-500/10">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Digite sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400"
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-neutral-400 transition hover:text-neutral-700"
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-neutral-500">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-neutral-300 accent-orange-500"
            />
            Lembrar-me
          </label>

          <button
            type="button"
            className="font-medium text-orange-600 transition hover:text-orange-700"
          >
            Esqueci a senha
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Entrando...
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" />
              Entrar
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Acesse sua conta"
          description="Carregando tela de login..."
          sideTitle="Sua operação mais organizada em poucos cliques."
          sideDescription="Acesse o painel e continue gerenciando atendimento, pedidos, caixa, estoque, clientes e relatórios em uma experiência moderna e simples."
          footerText="Ainda não possui uma conta?"
          footerLinkText="Criar conta grátis"
          footerLinkHref="/cadastro"
        >
          <div className="flex h-48 items-center justify-center">
            <div className="flex items-center gap-2 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
              Carregando login...
            </div>
          </div>
        </AuthShell>
      }
    >
      <LoginContent />
    </Suspense>
  );
}