"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";

export default function EsqueciSenhaPage() {
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleRecoverPassword(e: React.FormEvent) {
    e.preventDefault();

    const formattedEmail = email.trim().toLowerCase();

    if (!formattedEmail) {
      toast.warning("Informe seu e-mail.");
      return;
    }

    setLoading(true);

    const redirectTo = `${window.location.origin}/auth/callback?next=/redefinir-senha`;

    const { error } = await supabase.auth.resetPasswordForEmail(
      formattedEmail,
      {
        redirectTo,
      }
    );

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    setSent(true);
    toast.success("Enviamos o link de recuperação para seu e-mail.");
    setLoading(false);
  }

  return (
    <AuthShell
      title="Recuperar senha"
      description="Informe seu e-mail para receber um link seguro de redefinição de senha."
      sideTitle="Volte para sua operação em poucos minutos."
      sideDescription="O Menuzi enviará um link para você criar uma nova senha e acessar seu painel novamente."
      footerText="Lembrou sua senha?"
      footerLinkText="Entrar"
      footerLinkHref="/login"
    >
      <form onSubmit={handleRecoverPassword} className="space-y-5">
        {sent && (
          <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 dark:border-green-500/20 dark:bg-green-500/10">
            <p className="text-sm font-semibold text-green-700 dark:text-green-400">
              Link enviado com sucesso
            </p>

            <p className="mt-1 text-xs leading-5 text-green-700/80 dark:text-green-300">
              Verifique sua caixa de entrada e também a pasta de spam.
            </p>
          </div>
        )}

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

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <Mail className="h-4 w-4" />
              Enviar link de recuperação
            </>
          )}
        </button>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center gap-2 text-sm font-medium text-neutral-500 transition hover:text-orange-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para login
        </Link>
      </form>
    </AuthShell>
  );
}