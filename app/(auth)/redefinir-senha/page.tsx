"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";

export default function RedefinirSenhaPage() {
  const supabase = createClient();
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();

    if (!password.trim() || !confirmPassword.trim()) {
      toast.warning("Informe e confirme sua nova senha.");
      return;
    }

    if (password.length < 6) {
      toast.warning("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }

    if (password !== confirmPassword) {
      toast.warning("As senhas não conferem.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    toast.success("Senha atualizada com sucesso!");

    await supabase.auth.signOut({ scope: "local" });

    router.replace("/login");
    router.refresh();
  }

  return (
    <AuthShell
      title="Criar nova senha"
      description="Digite uma nova senha para recuperar o acesso ao painel do Menuzi."
      sideTitle="Sua conta protegida novamente."
      sideDescription="Após redefinir a senha, você poderá entrar normalmente no painel com suas novas credenciais."
      footerText="Já redefiniu a senha?"
      footerLinkText="Entrar"
      footerLinkHref="/login"
    >
      <form onSubmit={handleUpdatePassword} className="space-y-5">
        <div>
          <label className="mb-2 block text-sm font-medium text-neutral-700">
            Nova senha
          </label>

          <div className="flex h-12 items-center rounded-2xl border border-neutral-200 bg-white px-4 transition focus-within:border-orange-500 focus-within:ring-4 focus-within:ring-orange-500/10">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Mínimo de 6 caracteres"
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

        <div>
          <label className="mb-2 block text-sm font-medium text-neutral-700">
            Confirmar nova senha
          </label>

          <div className="flex h-12 items-center rounded-2xl border border-neutral-200 bg-white px-4 transition focus-within:border-orange-500 focus-within:ring-4 focus-within:ring-orange-500/10">
            <input
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Repita sua nova senha"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-transparent text-sm text-neutral-950 outline-none placeholder:text-neutral-400"
            />

            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="text-neutral-400 transition hover:text-neutral-700"
              aria-label={
                showConfirmPassword ? "Ocultar senha" : "Mostrar senha"
              }
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          <p className="mt-2 text-xs text-neutral-500">
            Use pelo menos 6 caracteres.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              <LockKeyhole className="h-4 w-4" />
              Atualizar senha
            </>
          )}
        </button>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center text-sm font-medium text-neutral-500 transition hover:text-orange-600"
        >
          Voltar para login
        </Link>
      </form>
    </AuthShell>
  );
}