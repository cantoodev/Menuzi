import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Filter,
  Globe2,
  Lock,
  MessageCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Timer,
  Unlock,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { MenuziLogo } from "@/components/brand/menuzi-logo";
import { createClient } from "@/lib/supabase/server";

type PlanType = "basic" | "pro";

type SubscriptionStatus =
  | "trialing"
  | "active"
  | "expired"
  | "canceled"
  | "blocked";

type EffectiveStatus = SubscriptionStatus;

type Company = {
  id: string;
  name: string;
  slug: string | null;
  whatsapp: string | null;
  city: string | null;
  state: string | null;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  subscription_status: SubscriptionStatus | null;
  plan_type: PlanType | null;
  blocked_at: string | null;
  blocked_reason: string | null;
  onboarding_completed: boolean | null;
};

type AdminSearchParams = {
  q?: string | string[];
  status?: string | string[];
  plan?: string | string[];
  onboarding?: string | string[];
};

const BASIC_PRICE = 49.9;
const PRO_PRICE = 79.9;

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

  if (role !== "admin") {
    redirect("/dashboard");
  }

  return supabase;
}

type AdminSupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function recordAdminCompanyEvent(
  supabase: AdminSupabaseClient,
  params: {
    companyId: string;
    eventType: string;
    title: string;
    description?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  await supabase.rpc("create_admin_company_event", {
    p_company_id: params.companyId,
    p_actor_id: user?.id || null,
    p_event_type: params.eventType,
    p_title: params.title,
    p_description: params.description || null,
    p_metadata: params.metadata || {},
  });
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
      plan_type: "pro",
      subscription_status: "trialing",
      trial_ends_at: baseDate.toISOString(),
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "trial_extended",
    title: `Trial prorrogado por ${days} dia(s)`,
    description: `Novo vencimento do trial: ${formatDate(baseDate.toISOString())}.`,
    metadata: { days, trial_ends_at: baseDate.toISOString() },
  });

  revalidatePath("/admin");
}

async function activateBasicCompany(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();
  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  const subscriptionEndsAt = new Date();
  subscriptionEndsAt.setDate(subscriptionEndsAt.getDate() + 30);

  await supabase
    .from("companies")
    .update({
      plan_type: "basic",
      subscription_status: "active",
      subscription_ends_at: subscriptionEndsAt.toISOString(),
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "plan_activated",
    title: "Plano Básico ativado por 30 dias",
    description: `Assinatura ativa até ${formatDate(subscriptionEndsAt.toISOString())}.`,
    metadata: { plan_type: "basic", subscription_ends_at: subscriptionEndsAt.toISOString() },
  });

  revalidatePath("/admin");
}

async function activateProCompany(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();
  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  const subscriptionEndsAt = new Date();
  subscriptionEndsAt.setDate(subscriptionEndsAt.getDate() + 30);

  await supabase
    .from("companies")
    .update({
      plan_type: "pro",
      subscription_status: "active",
      subscription_ends_at: subscriptionEndsAt.toISOString(),
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "plan_activated",
    title: "Plano Pro ativado por 30 dias",
    description: `Assinatura ativa até ${formatDate(subscriptionEndsAt.toISOString())}.`,
    metadata: { plan_type: "pro", subscription_ends_at: subscriptionEndsAt.toISOString() },
  });

  revalidatePath("/admin");
}

async function renewSubscription(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();

  const companyId = String(formData.get("companyId"));
  const days = Number(formData.get("days") || 30);
  const planType = String(formData.get("planType") || "pro") as PlanType;

  if (!companyId || Number.isNaN(days)) return;
  if (planType !== "basic" && planType !== "pro") return;

  const { data: companyData } = await supabase
    .from("companies")
    .select("subscription_ends_at")
    .eq("id", companyId)
    .single();

  const now = new Date();
  const currentEnd = companyData?.subscription_ends_at
    ? new Date(companyData.subscription_ends_at)
    : now;
  const baseDate = currentEnd > now ? currentEnd : now;

  baseDate.setDate(baseDate.getDate() + days);

  await supabase
    .from("companies")
    .update({
      plan_type: planType,
      subscription_status: "active",
      subscription_ends_at: baseDate.toISOString(),
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "subscription_renewed",
    title: `Plano ${getPlanLabel(planType)} renovado por ${days} dia(s)`,
    description: `Novo vencimento da assinatura: ${formatDate(baseDate.toISOString())}.`,
    metadata: { plan_type: planType, days, subscription_ends_at: baseDate.toISOString() },
  });

  revalidatePath("/admin");
}

async function expireCompany(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();
  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  const now = new Date().toISOString();

  await supabase
    .from("companies")
    .update({
      subscription_status: "expired",
      trial_ends_at: now,
      subscription_ends_at: now,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "company_expired",
    title: "Empresa expirada manualmente",
    description: "Trial e assinatura foram encerrados manualmente.",
    metadata: { expired_at: now },
  });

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

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "company_canceled",
    title: "Empresa cancelada",
    description: "Assinatura/conta marcada como cancelada manualmente.",
  });

  revalidatePath("/admin");
}

async function blockCompany(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();

  const companyId = String(formData.get("companyId"));
  const blockedReason = String(formData.get("blockedReason") || "").trim();

  if (!companyId) return;

  const blockedAt = new Date().toISOString();
  const reason =
    blockedReason ||
    "Empresa bloqueada manualmente pelo administrador do Menuzi.";

  await supabase
    .from("companies")
    .update({
      subscription_status: "blocked",
      blocked_at: blockedAt,
      blocked_reason: reason,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "company_blocked",
    title: "Empresa bloqueada",
    description: reason,
    metadata: { blocked_at: blockedAt },
  });

  revalidatePath("/admin");
}

async function unblockCompany(formData: FormData) {
  "use server";

  const supabase = await requireAdmin();
  const companyId = String(formData.get("companyId"));

  if (!companyId) return;

  await supabase
    .from("companies")
    .update({
      subscription_status: "active",
      blocked_at: null,
      blocked_reason: null,
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "company_unblocked",
    title: "Empresa desbloqueada",
    description: "Bloqueio removido manualmente pelo administrador.",
  });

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
    .update({ plan_type: planType })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    eventType: "plan_changed",
    title: `Plano alterado para ${getPlanLabel(planType)}`,
    description: "Plano da empresa alterado manualmente pelo administrador.",
    metadata: { plan_type: planType },
  });

  revalidatePath("/admin");
}

function getStringSearchParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
}

function normalizeText(value: string | null | undefined) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function normalizePhone(value: string | null | undefined) {
  return String(value || "").replace(/\D/g, "");
}

function getWhatsAppUrl(phone: string | null) {
  const digits = normalizePhone(phone);

  if (!digits) return null;

  const normalizedPhone = digits.length <= 11 ? `55${digits}` : digits;

  return `https://wa.me/${normalizedPhone}`;
}

function getDaysRemaining(value: string | null) {
  if (!value) return null;

  const now = new Date();
  const endDate = new Date(value);

  now.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);

  return Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function formatDate(date: string | null) {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatMoney(value: number) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getEffectiveStatus(company: Company): EffectiveStatus {
  const status = company.subscription_status;

  if (status === "blocked" || company.blocked_at) return "blocked";

  if (status === "active") {
    const subscriptionDaysRemaining = getDaysRemaining(
      company.subscription_ends_at,
    );

    if (subscriptionDaysRemaining !== null && subscriptionDaysRemaining < 0) {
      return "expired";
    }

    return "active";
  }

  if (status === "trialing") {
    const trialDaysRemaining = getDaysRemaining(company.trial_ends_at);

    if (trialDaysRemaining !== null && trialDaysRemaining < 0) {
      return "expired";
    }

    return "trialing";
  }

  return status || "expired";
}

function getStatusLabel(company: Company) {
  const status = getEffectiveStatus(company);

  if (status === "active") return "Ativa";
  if (status === "blocked") return "Bloqueada";
  if (status === "canceled") return "Cancelada";
  if (status === "expired") return "Expirada";
  if (status === "trialing") return "Teste ativo";

  return "Sem status";
}

function getStatusClass(company: Company) {
  const status = getEffectiveStatus(company);
  const trialDaysRemaining = getDaysRemaining(company.trial_ends_at);
  const subscriptionDaysRemaining = getDaysRemaining(
    company.subscription_ends_at,
  );

  if (status === "active") {
    if (subscriptionDaysRemaining !== null && subscriptionDaysRemaining <= 3) {
      return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
    }

    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "expired" || status === "canceled" || status === "blocked") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  if (
    status === "trialing" &&
    trialDaysRemaining !== null &&
    trialDaysRemaining <= 3
  ) {
    return "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400";
  }

  return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
}

function getStatusIcon(company: Company) {
  const status = getEffectiveStatus(company);

  if (status === "active") return CheckCircle2;
  if (status === "expired" || status === "canceled" || status === "blocked")
    return XCircle;

  const trialDaysRemaining = getDaysRemaining(company.trial_ends_at);

  if (
    status === "trialing" &&
    trialDaysRemaining !== null &&
    trialDaysRemaining <= 3
  ) {
    return AlertTriangle;
  }

  return Clock;
}

function getRemainingLabel(company: Company) {
  const status = getEffectiveStatus(company);

  const daysRemaining =
    status === "active"
      ? getDaysRemaining(company.subscription_ends_at)
      : getDaysRemaining(company.trial_ends_at);

  if (daysRemaining === null) return "Sem vencimento";
  if (daysRemaining < 0) return `Expirou há ${Math.abs(daysRemaining)} dia(s)`;
  if (daysRemaining === 0) return "Expira hoje";

  return `${daysRemaining} dia(s)`;
}

function getRemainingClass(company: Company) {
  const status = getEffectiveStatus(company);

  if (status === "expired" || status === "blocked" || status === "canceled") {
    return "text-red-600 dark:text-red-400";
  }

  const daysRemaining =
    status === "active"
      ? getDaysRemaining(company.subscription_ends_at)
      : getDaysRemaining(company.trial_ends_at);

  if (daysRemaining === null) return "text-neutral-500 dark:text-neutral-400";
  if (daysRemaining < 0) return "text-red-600 dark:text-red-400";
  if (daysRemaining <= 3) return "text-orange-600 dark:text-orange-400";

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

function companyMatchesFilters(
  company: Company,
  filters: {
    query: string;
    status: string;
    plan: string;
    onboarding: string;
  },
) {
  const searchable = normalizeText(
    [
      company.name,
      company.slug,
      company.whatsapp,
      company.city,
      company.state,
      company.id,
    ]
      .filter(Boolean)
      .join(" "),
  );

  if (filters.query && !searchable.includes(normalizeText(filters.query))) {
    return false;
  }

  if (filters.status && filters.status !== "all") {
    if (getEffectiveStatus(company) !== filters.status) {
      return false;
    }
  }

  if (filters.plan && filters.plan !== "all") {
    if ((company.plan_type || "basic") !== filters.plan) {
      return false;
    }
  }

  if (filters.onboarding && filters.onboarding !== "all") {
    const onboardingValue =
      company.onboarding_completed === true ? "completed" : "pending";

    if (onboardingValue !== filters.onboarding) {
      return false;
    }
  }

  return true;
}

function sortCompanies(companies: Company[]) {
  return [...companies].sort((a, b) => {
    const statusPriority: Record<EffectiveStatus, number> = {
      blocked: 0,
      expired: 1,
      trialing: 2,
      active: 3,
      canceled: 4,
    };

    const statusA = getEffectiveStatus(a);
    const statusB = getEffectiveStatus(b);

    if (statusPriority[statusA] !== statusPriority[statusB]) {
      return statusPriority[statusA] - statusPriority[statusB];
    }

    const dateA = new Date(
      a.trial_starts_at || a.subscription_ends_at || 0,
    ).getTime();
    const dateB = new Date(
      b.trial_starts_at || b.subscription_ends_at || 0,
    ).getTime();

    return dateB - dateA;
  });
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams?: Promise<AdminSearchParams>;
}) {
  const supabase = await requireAdmin();
  const params = (await searchParams) || {};

  const query = getStringSearchParam(params.q);
  const statusFilter = getStringSearchParam(params.status) || "all";
  const planFilter = getStringSearchParam(params.plan) || "all";
  const onboardingFilter = getStringSearchParam(params.onboarding) || "all";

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
      subscription_ends_at,
      subscription_status,
      plan_type,
      blocked_at,
      blocked_reason,
      onboarding_completed
    `,
    )
    .order("trial_starts_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const companies = (companiesData || []) as Company[];

  const filteredCompanies = sortCompanies(
    companies.filter((company) =>
      companyMatchesFilters(company, {
        query,
        status: statusFilter,
        plan: planFilter,
        onboarding: onboardingFilter,
      }),
    ),
  );

  const totalCompanies = companies.length;
  const activeTrials = companies.filter(
    (company) => getEffectiveStatus(company) === "trialing",
  ).length;
  const expiredCompanies = companies.filter(
    (company) => getEffectiveStatus(company) === "expired",
  ).length;
  const activeSubscriptions = companies.filter(
    (company) => getEffectiveStatus(company) === "active",
  ).length;
  const proCompanies = companies.filter(
    (company) => company.plan_type === "pro",
  ).length;
  const blockedCompanies = companies.filter(
    (company) => getEffectiveStatus(company) === "blocked",
  ).length;
  const canceledCompanies = companies.filter(
    (company) => getEffectiveStatus(company) === "canceled",
  ).length;

  const estimatedMrr = companies
    .filter((company) => getEffectiveStatus(company) === "active")
    .reduce((total, company) => {
      return total + (company.plan_type === "pro" ? PRO_PRICE : BASIC_PRICE);
    }, 0);

  const expiringSoon = companies.filter((company) => {
    const status = getEffectiveStatus(company);
    const daysRemaining =
      status === "active"
        ? getDaysRemaining(company.subscription_ends_at)
        : getDaysRemaining(company.trial_ends_at);

    return (
      (status === "trialing" || status === "active") &&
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
      title: "Assinaturas",
      value: String(activeSubscriptions),
      description: "Clientes ativos",
      icon: CheckCircle2,
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-500/10",
    },
    {
      title: "MRR estimado",
      value: formatMoney(estimatedMrr),
      description: "Baseado nos planos ativos",
      icon: Crown,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
  ];

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section id="visao-geral" className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <MenuziLogo size="md" />

                <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Administrativo
                </span>
              </div>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Controle empresas, planos, trials, ativações manuais e bloqueios
                do Menuzi em uma visão mais organizada para operação e suporte.
              </p>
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
                  className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 transition hover:-translate-y-0.5 hover:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900"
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

          <div id="alertas" className="mt-4 grid gap-3 md:grid-cols-4">
            {expiringSoon > 0 && (
              <AlertCard
                icon={AlertTriangle}
                text={`${expiringSoon} empresa(s) vencendo em até 3 dias.`}
                className="border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400"
              />
            )}

            {expiredCompanies > 0 && (
              <AlertCard
                icon={XCircle}
                text={`${expiredCompanies} empresa(s) expirada(s).`}
                className="border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
              />
            )}

            {blockedCompanies > 0 && (
              <AlertCard
                icon={Ban}
                text={`${blockedCompanies} empresa(s) bloqueada(s).`}
                className="border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
              />
            )}

            {canceledCompanies > 0 && (
              <AlertCard
                icon={XCircle}
                text={`${canceledCompanies} empresa(s) cancelada(s).`}
                className="border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300"
              />
            )}
          </div>
        </div>
      </section>



      <AdminNavbar
        totalCompanies={totalCompanies}
        activeTrials={activeTrials}
        activeSubscriptions={activeSubscriptions}
        expiredCompanies={expiredCompanies}
        blockedCompanies={blockedCompanies}
        canceledCompanies={canceledCompanies}
        expiringSoon={expiringSoon}
      />

      <section id="empresas" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-xl font-bold text-neutral-950 dark:text-neutral-50">
              Empresas cadastradas
            </h2>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Gerencie o período de teste, assinatura, bloqueio e plano de cada
              empresa.
            </p>
          </div>

          <div className="rounded-full bg-white px-4 py-2 text-xs font-medium text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
            {filteredCompanies.length} de {totalCompanies} empresa(s)
          </div>
        </div>

        <form className="mb-5 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="grid gap-3 lg:grid-cols-[1fr_180px_160px_190px_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                name="q"
                defaultValue={query}
                placeholder="Buscar por nome, slug, WhatsApp ou ID..."
                className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-3 text-sm outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-800 dark:bg-neutral-950"
              />
            </div>

            <SelectFilter
              name="status"
              defaultValue={statusFilter}
              label="Status"
            >
              <option value="all">Todos status</option>
              <option value="trialing">Trial ativo</option>
              <option value="active">Ativo</option>
              <option value="expired">Expirado</option>
              <option value="blocked">Bloqueado</option>
              <option value="canceled">Cancelado</option>
            </SelectFilter>

            <SelectFilter name="plan" defaultValue={planFilter} label="Plano">
              <option value="all">Todos planos</option>
              <option value="basic">Básico</option>
              <option value="pro">Pro</option>
            </SelectFilter>

            <SelectFilter
              name="onboarding"
              defaultValue={onboardingFilter}
              label="Onboarding"
            >
              <option value="all">Todos</option>
              <option value="completed">Concluído</option>
              <option value="pending">Pendente</option>
            </SelectFilter>

            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              <button className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600">
                <Filter className="h-4 w-4" />
                Filtrar
              </button>

              <Link
                href="/admin"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <RefreshCw className="h-4 w-4" />
                Limpar
              </Link>
            </div>
          </div>
        </form>

        {companies.length === 0 ? (
          <EmptyState
            title="Nenhuma empresa cadastrada"
            description="As empresas criadas no cadastro aparecerão aqui."
          />
        ) : filteredCompanies.length === 0 ? (
          <EmptyState
            title="Nenhuma empresa encontrada"
            description="Ajuste os filtros ou limpe a busca para ver todas as empresas."
          />
        ) : (
          <div className="grid gap-4">
            {filteredCompanies.map((company) => {
              const statusLabel = getStatusLabel(company);
              const statusClass = getStatusClass(company);
              const StatusIcon = getStatusIcon(company);
              const PlanIcon = getPlanIcon(company.plan_type);
              const planClass = getPlanClass(company.plan_type);
              const planLabel = getPlanLabel(company.plan_type);

              const publicMenuPath = company.slug
                ? `/cardapio/${company.slug}`
                : null;
              const isBlocked = getEffectiveStatus(company) === "blocked";
              const whatsAppUrl = getWhatsAppUrl(company.whatsapp);

              return (
                <article
                  key={company.id}
                  className="overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <div className="grid gap-0 xl:grid-cols-[1fr_330px] xl:items-stretch">
                    <div className="min-w-0 p-5">
                      <div className="flex min-w-0 items-start gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 ring-1 ring-orange-100 dark:bg-orange-500/10 dark:ring-orange-500/20">
                          <Building2 className="h-6 w-6 text-orange-600 dark:text-orange-400" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-lg font-bold text-neutral-950 dark:text-neutral-50">
                              {company.name}
                            </h3>

                            <Badge className={statusClass} icon={StatusIcon}>
                              {statusLabel}
                            </Badge>

                            <Badge className={planClass} icon={PlanIcon}>
                              Plano {planLabel}
                            </Badge>

                            {company.onboarding_completed === true ? (
                              <Badge
                                className="border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400"
                                icon={CheckCircle2}
                              >
                                Onboarding OK
                              </Badge>
                            ) : (
                              <Badge
                                className="border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400"
                                icon={AlertTriangle}
                              >
                                Onboarding pendente
                              </Badge>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-500 dark:text-neutral-400">
                            <span>
                              {company.slug
                                ? `/cardapio/${company.slug}`
                                : "Sem slug"}
                            </span>
                            <span className="hidden h-1 w-1 rounded-full bg-neutral-300 sm:block" />
                            <span>
                              {company.whatsapp || "WhatsApp não configurado"}
                            </span>
                            <span className="hidden h-1 w-1 rounded-full bg-neutral-300 sm:block" />
                            <span>ID: {company.id.slice(0, 8)}...</span>
                          </div>

                          {company.blocked_reason && (
                            <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
                              <strong>Motivo do bloqueio:</strong>{" "}
                              {company.blocked_reason}
                            </div>
                          )}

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

                            {whatsAppUrl && (
                              <a
                                href={whatsAppUrl}
                                target="_blank"
                                className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 transition hover:bg-green-100 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                WhatsApp
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 grid gap-3 md:grid-cols-4">
                        <InfoBox
                          icon={CalendarClock}
                          title="Início do teste"
                          value={formatDate(company.trial_starts_at)}
                        />
                        <InfoBox
                          icon={Timer}
                          title="Fim do teste"
                          value={formatDate(company.trial_ends_at)}
                        />
                        <InfoBox
                          icon={CalendarClock}
                          title="Fim assinatura"
                          value={formatDate(company.subscription_ends_at)}
                        />
                        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                            <Clock className="h-4 w-4" />
                            Restante
                          </div>

                          <p
                            className={`mt-2 font-semibold ${getRemainingClass(company)}`}
                          >
                            {getRemainingLabel(company)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950 xl:border-l xl:border-t-0">
                      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        Ações administrativas
                      </p>

                      <div className="mt-4 grid gap-3">
                        <Link
                          href={`/admin/empresas/${company.id}`}
                          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-3 text-xs font-bold text-white transition hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-white"
                        >
                          Ver detalhes da empresa
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>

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
                                className={`inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${company.plan_type !== "pro" ? "bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950" : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"}`}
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
                                className={`inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${company.plan_type === "pro" ? "bg-orange-500 text-white" : "border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20"}`}
                              >
                                <Crown className="h-3.5 w-3.5" />
                                Pro
                              </button>
                            </form>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <form action={extendTrial}>
                            <input
                              type="hidden"
                              name="companyId"
                              value={company.id}
                            />
                            <input type="hidden" name="days" value="7" />

                            <ActionButton variant="neutral" icon={Plus}>
                              Trial +7
                            </ActionButton>
                          </form>

                          <form action={extendTrial}>
                            <input
                              type="hidden"
                              name="companyId"
                              value={company.id}
                            />
                            <input type="hidden" name="days" value="10" />

                            <ActionButton variant="neutral" icon={Plus}>
                              Trial +10
                            </ActionButton>
                          </form>
                        </div>

                        <form action={activateBasicCompany}>
                          <input
                            type="hidden"
                            name="companyId"
                            value={company.id}
                          />

                          <ActionButton variant="neutral" icon={Lock}>
                            Ativar Básico por 30 dias
                          </ActionButton>
                        </form>

                        <form action={activateProCompany}>
                          <input
                            type="hidden"
                            name="companyId"
                            value={company.id}
                          />

                          <ActionButton variant="success" icon={CheckCircle2}>
                            Ativar Pro por 30 dias
                          </ActionButton>
                        </form>

                        <form action={renewSubscription}>
                          <input
                            type="hidden"
                            name="companyId"
                            value={company.id}
                          />
                          <input
                            type="hidden"
                            name="planType"
                            value={company.plan_type || "pro"}
                          />
                          <input type="hidden" name="days" value="30" />

                          <ActionButton variant="softSuccess" icon={RotateCcw}>
                            Renovar plano atual +30 dias
                          </ActionButton>
                        </form>

                        <div className="grid grid-cols-2 gap-2">
                          <form action={expireCompany}>
                            <input
                              type="hidden"
                              name="companyId"
                              value={company.id}
                            />

                            <ActionButton
                              variant="warning"
                              icon={AlertTriangle}
                            >
                              Expirar
                            </ActionButton>
                          </form>

                          <form action={cancelCompany}>
                            <input
                              type="hidden"
                              name="companyId"
                              value={company.id}
                            />

                            <ActionButton variant="danger" icon={XCircle}>
                              Cancelar
                            </ActionButton>
                          </form>
                        </div>

                        {isBlocked ? (
                          <form action={unblockCompany}>
                            <input
                              type="hidden"
                              name="companyId"
                              value={company.id}
                            />

                            <ActionButton variant="success" icon={Unlock}>
                              Desbloquear empresa
                            </ActionButton>
                          </form>
                        ) : (
                          <form
                            action={blockCompany}
                            className="rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/20 dark:bg-red-500/10"
                          >
                            <input
                              type="hidden"
                              name="companyId"
                              value={company.id}
                            />

                            <input
                              name="blockedReason"
                              placeholder="Motivo do bloqueio"
                              className="mb-2 h-9 w-full rounded-lg border border-red-200 bg-white px-3 text-xs text-neutral-950 outline-none placeholder:text-red-300 focus:border-red-400 dark:border-red-500/20 dark:bg-neutral-950 dark:text-neutral-50"
                            />

                            <ActionButton variant="solidDanger" icon={Ban}>
                              Bloquear empresa
                            </ActionButton>
                          </form>
                        )}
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


function AdminNavbar({
  totalCompanies,
  activeTrials,
  activeSubscriptions,
  expiredCompanies,
  blockedCompanies,
  canceledCompanies,
  expiringSoon,
}: {
  totalCompanies: number;
  activeTrials: number;
  activeSubscriptions: number;
  expiredCompanies: number;
  blockedCompanies: number;
  canceledCompanies: number;
  expiringSoon: number;
}) {
  const navItems = [
    {
      label: "Visão geral",
      href: "/admin#visao-geral",
      icon: ShieldCheck,
      count: null,
      className: "text-neutral-700 dark:text-neutral-300",
    },
    {
      label: "Empresas",
      href: "/admin#empresas",
      icon: Building2,
      count: totalCompanies,
      className: "text-neutral-700 dark:text-neutral-300",
    },
    {
      label: "Trials",
      href: "/admin?status=trialing#empresas",
      icon: Timer,
      count: activeTrials,
      className: "text-blue-700 dark:text-blue-400",
    },
    {
      label: "Ativas",
      href: "/admin?status=active#empresas",
      icon: CheckCircle2,
      count: activeSubscriptions,
      className: "text-green-700 dark:text-green-400",
    },
    {
      label: "Vencendo",
      href: "/admin#alertas",
      icon: AlertTriangle,
      count: expiringSoon,
      className: "text-orange-700 dark:text-orange-400",
    },
    {
      label: "Expiradas",
      href: "/admin?status=expired#empresas",
      icon: XCircle,
      count: expiredCompanies,
      className: "text-red-700 dark:text-red-400",
    },
    {
      label: "Bloqueadas",
      href: "/admin?status=blocked#empresas",
      icon: Ban,
      count: blockedCompanies,
      className: "text-red-700 dark:text-red-400",
    },
    {
      label: "Canceladas",
      href: "/admin?status=canceled#empresas",
      icon: XCircle,
      count: canceledCompanies,
      className: "text-neutral-700 dark:text-neutral-300",
    },
  ];

  return (
    <div className="sticky top-0 z-30 border-b border-neutral-200/80 bg-neutral-100/90 backdrop-blur-2xl dark:border-neutral-800/80 dark:bg-neutral-950/90">
      <div className="mx-auto w-full max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-600 dark:text-orange-400">
              Central SaaS
            </p>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Navegue por status, alertas e empresas sem perder o contexto.
            </p>
          </div>

          <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:px-0">
            <div className="flex w-max items-center gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 text-xs font-bold shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:bg-orange-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-orange-500/20 dark:hover:bg-orange-500/10 ${item.className}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}

                    {item.count !== null && (
                      <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-100 px-1.5 text-[11px] font-black text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
                        {item.count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AlertCard({
  icon: Icon,
  text,
  className,
}: {
  icon: LucideIcon;
  text: string;
  className: string;
}) {
  return (
    <div className={`rounded-2xl border p-4 ${className}`}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4" />
        {text}
      </p>
    </div>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center dark:border-neutral-800 dark:bg-neutral-900">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-50 ring-1 ring-neutral-200 dark:bg-neutral-950 dark:ring-neutral-800">
        <Building2 className="h-6 w-6 text-neutral-400" />
      </div>

      <h3 className="mt-4 font-semibold text-neutral-950 dark:text-neutral-50">
        {title}
      </h3>

      <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}

function Badge({
  icon: Icon,
  children,
  className,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

function InfoBox({
  icon: Icon,
  title,
  value,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
        <Icon className="h-4 w-4" />
        {title}
      </div>

      <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
        {value}
      </p>
    </div>
  );
}

function SelectFilter({
  name,
  defaultValue,
  label,
  children,
}: {
  name: string;
  defaultValue: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select
        name={name}
        defaultValue={defaultValue}
        className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm outline-none transition focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 dark:border-neutral-800 dark:bg-neutral-950"
      >
        {children}
      </select>
    </label>
  );
}

function ActionButton({
  icon: Icon,
  children,
  variant,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  variant:
    | "neutral"
    | "success"
    | "softSuccess"
    | "warning"
    | "danger"
    | "solidDanger";
}) {
  const classes = {
    neutral:
      "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800",
    success: "bg-green-600 text-white hover:bg-green-700",
    softSuccess:
      "border border-green-200 bg-green-50 text-green-700 hover:bg-green-100 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20",
    warning:
      "border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:hover:bg-orange-500/20",
    danger:
      "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20",
    solidDanger: "bg-red-600 text-white hover:bg-red-700",
  };

  return (
    <button
      className={`inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition ${classes[variant]}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}
