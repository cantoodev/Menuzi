"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";

export default function CadastroPage() {
  const supabase = createClient();
  const router = useRouter();

  const [companyName, setCompanyName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  function normalizeSlug(value: string) {
    return value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function generateUniqueSlug(value: string) {
    const baseSlug = normalizeSlug(value);

    if (!baseSlug) return "";

    const randomSuffix = Math.random().toString(36).slice(2, 7);

    return `${baseSlug}-${randomSuffix}`;
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();

    const formattedCompanyName = companyName.trim();
    const formattedOwnerName = ownerName.trim();
    const formattedEmail = email.trim().toLowerCase();

    if (
      !formattedCompanyName ||
      !formattedOwnerName ||
      !formattedEmail ||
      !password.trim()
    ) {
      toast.warning("Preencha todos os campos.");
      return;
    }

    if (password.length < 6) {
      toast.warning("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }

    const companySlug = generateUniqueSlug(formattedCompanyName);

    if (!companySlug) {
      toast.warning("Informe um nome válido para o restaurante.");
      return;
    }

    setLoading(true);

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: formattedEmail,
      password,
      options: {
        data: {
          name: formattedOwnerName,
          company_name: formattedCompanyName,
        },
      },
    });

    if (authError) {
      toast.error(authError.message);
      setLoading(false);
      return;
    }

    const userId = authData.user?.id;

    if (!userId) {
      toast.error("Não foi possível criar o usuário.");
      setLoading(false);
      return;
    }

    const trialStartsAt = new Date();
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 10);

    const { data: companyData, error: companyError } = await supabase
      .from("companies")
      .insert({
        name: formattedCompanyName,
        slug: companySlug,
        brand_color: "#f97316",
        menu_theme: "default",
        menu_layout: "default",
        plan_type: "basic",
        subscription_status: "trialing",
        trial_starts_at: trialStartsAt.toISOString(),
        trial_ends_at: trialEndsAt.toISOString(),
        is_store_open: true,
        average_preparation_time: 30,
      })
      .select("id")
      .single();

    if (companyError) {
      toast.error(companyError.message);
      setLoading(false);
      return;
    }

    const { error: profileError } = await supabase.from("profiles").insert({
      id: userId,
      company_id: companyData.id,
      full_name: formattedOwnerName,
      role: "owner",
    });

    if (profileError) {
      toast.error(profileError.message);
      setLoading(false);
      return;
    }

    toast.success("Conta criada com sucesso!");

    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell
      title="Crie sua conta"
      description="Comece seu teste grátis e configure sua loja para vender, atender e acompanhar sua operação pelo Menuzi."
      sideTitle="Organize seu restaurante em poucos minutos."
      sideDescription="Cadastre sua loja, monte seu cardápio, controle mesas, vendas, caixa, clientes, delivery e relatórios em uma experiência moderna e responsiva."
      footerText="Já possui uma conta?"
      footerLinkText="Entrar"
      footerLinkHref="/login"
    >
      <form onSubmit={handleRegister} className="space-y-4">
        <div>
          <label className="mb-2 block text-sm font-medium text-neutral-700">
            Nome do restaurante
          </label>

          <input
            type="text"
            placeholder="Ex: Restaurante Sabor Mineiro"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="h-12 w-full rounded-2xl border border-neutral-200 bg-white px-4 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-neutral-700">
            Seu nome
          </label>

          <input
            type="text"
            placeholder="Ex: Lucas Henrique"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="h-12 w-full rounded-2xl border border-neutral-200 bg-white px-4 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
          />
        </div>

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

          <p className="mt-2 text-xs text-neutral-500">
            Use pelo menos 6 caracteres.
          </p>
        </div>

        <div className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3">
          <p className="text-sm font-medium text-orange-700">
            Teste grátis por 10 dias
          </p>

          <p className="mt-1 text-xs leading-5 text-orange-700/80">
            Sua loja será criada com o período de teste ativo automaticamente.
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
              Criando conta...
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              Criar conta grátis
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}