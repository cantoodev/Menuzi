import Link from "next/link";

import { MenuziLogo } from "@/components/brand/menuzi-logo";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Globe2,
  Lock,
  Plus,
  ShieldCheck,
  Timer,
  XCircle,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";

type PlanType = "basic" | "pro";

type Company = {
  id: string;
  name: string;
  slug: string | null;
  whatsapp: string | null;
  city: string | null;
  state: string | null;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  subscription_status: string | null;
  plan_type: PlanType | null;
};

async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/admin");
  }

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    redirect("/dashboard");
  }

  const role = profileData?.[0]?.role;

  if (role !== "admin" && role !== "owner") {
    redirect("/dashboard");
  }

  return supabase;
}

async function extendTrial(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();

  const companyId = String(formData.get("companyId"));
  const days = Number(formData.get("days") || 10);

  if (!companyId || Number.isNaN(days)) return;

  const { data: companyData } = await supabase
    .from("companies")
    .select("trial_ends_at")
    .eq("id", companyId)
    .single();

  const now = new Date();

  const currentEnd = companyData?.trial_ends_at
    ? new Date(companyData.trial_ends_at)
    : now;

  const baseDate = currentEnd > now ? currentEnd : now;

  baseDate.setDate(baseDate.getDate() + days);

  await supabase
    .from("companies")
    .update({
      trial_ends_at: baseDate.toISOString(),
      subscription_status: "trialing",
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  revalidatePath("/admin");
}

async function activateCompany(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();

  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  await supabase
    .from("companies")
    .update({
      plan_type: "pro",
      subscription_status: "active",
      subscription_starts_at: new Date().toISOString(),
      subscription_ends_at: null,
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  revalidatePath("/admin");
}

async function expireCompany(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();

  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  await supabase
    .from("companies")
    .update({
      subscription_status: "expired",
      trial_ends_at: new Date().toISOString(),
    })
    .eq("id", companyId);

  revalidatePath("/admin");
}

async function cancelCompany(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();

  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  await supabase
    .from("companies")
    .update({
      subscription_status: "canceled",
    })
    .eq("id", companyId);

  revalidatePath("/admin");
}

async function updateCompanyPlan(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();

  const companyId = String(formData.get("companyId"));
  const planType = String(formData.get("planType")) as PlanType;

  if (!companyId) return;

  if (planType !== "basic" && planType !== "pro") return;

  await supabase
    .from("companies")
    .update({
      plan_type: planType,
    })
    .eq("id", companyId);

  revalidatePath("/admin");
}

function getDaysRemaining(trialEndsAt: string | null) {
  if (!trialEndsAt) return null;

  const today = new Date();
  const endDate = new Date(trialEndsAt);

  today.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);

  const diffTime = endDate.getTime() - today.getTime();

  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function formatDate(date: string | null) {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStatusLabel(status: string | null, daysRemaining: number | null) {
  if (status === "active") return "Ativa";
  if (status === "blocked") return "Bloqueada";
  if (status === "canceled") return "Cancelada";
  if (status === "expired") return "Expirada";

  if (status === "trialing") {
    if (daysRemaining !== null && daysRemaining < 0) {
      return "Expirada";
    }

    return "Teste ativo";
  }

  return "Sem status";
}

function getStatusClass(status: string | null, daysRemaining: number | null) {
  if (status === "active") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (
    status === "expired" ||
    status === "canceled" ||
    status === "blocked" ||
    (status === "trialing" && daysRemaining !== null && daysRemaining < 0)
  ) {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  if (status === "trialing" && daysRemaining !== null && daysRemaining <= 3) {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
}

function getStatusIcon(status: string | null, daysRemaining: number | null) {
  if (status === "active") return CheckCircle2;

  if (
    status === "expired" ||
    status === "canceled" ||
    status === "blocked" ||
    (status === "trialing" && daysRemaining !== null && daysRemaining < 0)
  ) {
    return XCircle;
  }

  if (status === "trialing" && daysRemaining !== null && daysRemaining <= 3) {
    return AlertTriangle;
  }

  return Clock;
}

function getDaysRemainingLabel(daysRemaining: number | null) {
  if (daysRemaining === null) return "-";

  if (daysRemaining < 0) {
    return `Expirou há ${Math.abs(daysRemaining)} dia(s)`;
  }

  if (daysRemaining === 0) {
    return "Expira hoje";
  }

  return `${daysRemaining} dia(s)`;
}

function getDaysRemainingClass(daysRemaining: number | null) {
  if (daysRemaining === null) {
    return "text-neutral-500 dark:text-neutral-400";
  }

  if (daysRemaining < 0) {
    return "text-red-600 dark:text-red-400";
  }

  if (daysRemaining <= 3) {
    return "text-orange-600 dark:text-orange-400";
  }

  return "text-green-600 dark:text-green-400";
}

function getPlanLabel(planType: PlanType | null) {
  if (planType === "pro") return "Pro";

  return "Básico";
}

function getPlanClass(planType: PlanType | null) {
  if (planType === "pro") {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  return "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
}

function getPlanIcon(planType: PlanType | null) {
  if (planType === "pro") return Crown;

  return Lock;
}

export default async function AdminPage() {
  const supabase = await requireAdmin();

  const { data: companiesData, error } = await supabase
    .from("companies")
    .select(
      `
      id,
      name,
      slug,
      whatsapp,
      city,
      state,
      trial_starts_at,
      trial_ends_at,
      subscription_status,
      plan_type
    `
    )
    .order("trial_starts_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const companies = (companiesData || []) as Company[];

  const totalCompanies = companies.length;

  const activeTrials = companies.filter((company) => {
    const daysRemaining = getDaysRemaining(company.trial_ends_at);

    return (
      company.subscription_status === "trialing" &&
      daysRemaining !== null &&
      daysRemaining >= 0
    );
  }).length;

  const expiredTrials = companies.filter((company) => {
    const daysRemaining = getDaysRemaining(company.trial_ends_at);

    return (
      company.subscription_status === "expired" ||
      (company.subscription_status === "trialing" &&
        daysRemaining !== null &&
        daysRemaining < 0)
    );
  }).length;

  const activeSubscriptions = companies.filter(
    (company) => company.subscription_status === "active"
  ).length;

  const proCompanies = companies.filter(
    (company) => company.plan_type === "pro"
  ).length;

  const expiringSoon = companies.filter((company) => {
    const daysRemaining = getDaysRemaining(company.trial_ends_at);

    return (
      company.subscription_status === "trialing" &&
      daysRemaining !== null &&
      daysRemaining >= 0 &&
      daysRemaining <= 3
    );
  }).length;

  const stats = [
    {
      title: "Empresas",
      value: String(totalCompanies),
      description: "Contas criadas",
      icon: Building2,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Trials ativos",
      value: String(activeTrials),
      description: "Em teste grátis",
      icon: Timer,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      title: "Plano Pro",
      value: String(proCompanies),
      description: "Empresas no Pro",
      icon: Crown,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Assinaturas",
      value: String(activeSubscriptions),
      description: "Clientes ativos",
      icon: Crown,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
  ];

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <MenuziLogo size="md" />

                  <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Administrativo
                  </span>
                </div>
              </div>
            </div>

            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Ir para dashboard
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <div
                  key={stat.title}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                        {stat.title}
                      </p>

                      <h2 className="mt-3 text-3xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                        {stat.value}
                      </h2>

                      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
                        {stat.description}
                      </p>
                    </div>

                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.bg}`}
                    >
                      <Icon className={`h-5 w-5 ${stat.color}`} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {expiringSoon > 0 && (
            <div className="mt-4 rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
              <p className="flex items-center gap-2 text-sm font-semibold text-orange-700 dark:text-orange-400">
                <AlertTriangle className="h-4 w-4" />
                {expiringSoon} empresa(s) com trial expirando em até 3 dias.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-xl font-bold text-neutral-950 dark:text-neutral-50">
              Empresas cadastradas
            </h2>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Gerencie o período de teste, status da assinatura e plano de cada
              empresa.
            </p>
          </div>

          <div className="rounded-full bg-white px-4 py-2 text-xs font-medium text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
            {totalCompanies} empresa(s)
          </div>
        </div>

        {companies.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center dark:border-neutral-800 dark:bg-neutral-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-50 ring-1 ring-neutral-200 dark:bg-neutral-950 dark:ring-neutral-800">
              <Building2 className="h-6 w-6 text-neutral-400" />
            </div>

            <h3 className="mt-4 font-semibold text-neutral-950 dark:text-neutral-50">
              Nenhuma empresa cadastrada
            </h3>

            <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
              As empresas criadas no cadastro aparecerão aqui.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {companies.map((company) => {
              const daysRemaining = getDaysRemaining(company.trial_ends_at);

              const statusLabel = getStatusLabel(
                company.subscription_status,
                daysRemaining
              );

              const statusClass = getStatusClass(
                company.subscription_status,
                daysRemaining
              );

              const StatusIcon = getStatusIcon(
                company.subscription_status,
                daysRemaining
              );

              const PlanIcon = getPlanIcon(company.plan_type);
              const planClass = getPlanClass(company.plan_type);
              const planLabel = getPlanLabel(company.plan_type);

              const publicMenuPath = company.slug
                ? `/cardapio/${company.slug}`
                : null;

              return (
                <article
                  key={company.id}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <div className="grid gap-5 xl:grid-cols-[1fr_250px] xl:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:ring-orange-500/20">
                            <Building2 className="h-6 w-6 text-orange-600 dark:text-orange-400" />
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-lg font-bold text-neutral-950 dark:text-neutral-50">
                                {company.name}
                              </h3>

                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusClass}`}
                              >
                                <StatusIcon className="h-3.5 w-3.5" />
                                {statusLabel}
                              </span>

                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${planClass}`}
                              >
                                <PlanIcon className="h-3.5 w-3.5" />
                                Plano {planLabel}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-500 dark:text-neutral-400">
                              <span>
                                {company.slug
                                  ? `/cardapio/${company.slug}`
                                  : "Sem slug"}
                              </span>

                              <span className="hidden h-1 w-1 rounded-full bg-neutral-300 sm:block" />

                              <span>
                                {company.whatsapp ||
                                  "WhatsApp não configurado"}
                              </span>
                            </div>

                            <div className="mt-3 flex flex-wrap gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                                <Globe2 className="h-3.5 w-3.5" />
                                {[company.city, company.state]
                                  .filter(Boolean)
                                  .join(" - ") || "Local não informado"}
                              </span>

                              {publicMenuPath && (
                                <a
                                  href={publicMenuPath}
                                  target="_blank"
                                  className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-orange-600 transition hover:bg-orange-100 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Cardápio
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 grid gap-3 md:grid-cols-3">
                        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                            <CalendarClock className="h-4 w-4" />
                            Início do teste
                          </div>

                          <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
                            {formatDate(company.trial_starts_at)}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                            <Timer className="h-4 w-4" />
                            Expira em
                          </div>

                          <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
                            {formatDate(company.trial_ends_at)}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                            <Clock className="h-4 w-4" />
                            Restante
                          </div>

                          <p
                            className={`mt-2 font-semibold ${getDaysRemainingClass(
                              daysRemaining
                            )}`}
                          >
                            {getDaysRemainingLabel(daysRemaining)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        Ações administrativas
                      </p>

                      <div className="mt-4 grid gap-3">
                        <div className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
                          <p className="mb-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                            Plano da empresa
                          </p>

                          <div className="grid grid-cols-2 gap-2">
                            <form action={updateCompanyPlan}>
                              <input
                                type="hidden"
                                name="companyId"
                                value={company.id}
                              />
                              <input
                                type="hidden"
                                name="planType"
                                value="basic"
                              />

                              <button
                                className={`inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${
                                  company.plan_type !== "pro"
                                    ? "bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950"
                                    : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                                }`}
                              >
                                <Lock className="h-3.5 w-3.5" />
                                Básico
                              </button>
                            </form>

                            <form action={updateCompanyPlan}>
                              <input
                                type="hidden"
                                name="companyId"
                                value={company.id}
                              />
                              <input
                                type="hidden"
                                name="planType"
                                value="pro"
                              />

                              <button
                                className={`inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${
                                  company.plan_type === "pro"
                                    ? "bg-orange-500 text-white"
                                    : "border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"
                                }`}
                              >
                                <Crown className="h-3.5 w-3.5" />
                                Pro
                              </button>
                            </form>
                          </div>
                        </div>

                        <form action={extendTrial}>
                          <input
                            type="hidden"
                            name="companyId"
                            value={company.id}
                          />
                          <input type="hidden" name="days" value="7" />

                          <button className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800">
                            <Plus className="h-3.5 w-3.5" />
                            Prorrogar +7 dias
                          </button>
                        </form>

                        <form action={extendTrial}>
                          <input
                            type="hidden"
                            name="companyId"
                            value={company.id}
                          />
                          <input type="hidden" name="days" value="10" />

                          <button className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800">
                            <Plus className="h-3.5 w-3.5" />
                            Prorrogar +10 dias
                          </button>
                        </form>

                        <form action={activateCompany}>
                          <input
                            type="hidden"
                            name="companyId"
                            value={company.id}
                          />

                          <button className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-3 text-xs font-semibold text-white transition hover:bg-green-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Ativar assinatura
                          </button>
                        </form>

                        <form action={expireCompany}>
                          <input
                            type="hidden"
                            name="companyId"
                            value={company.id}
                          />

                          <button className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Marcar expirado
                          </button>
                        </form>

                        <form action={cancelCompany}>
                          <input
                            type="hidden"
                            name="companyId"
                            value={company.id}
                          />

                          <button className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20">
                            <XCircle className="h-3.5 w-3.5" />
                            Cancelar empresa
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}