import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Building2,
  CheckCircle2,
  Crown,
  Filter,
  RefreshCw,
  Search,
  ShieldCheck,
  Timer,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { MenuziLogo } from "@/components/brand/menuzi-logo";
import {
  AdminCompanyCard,
  type AdminCompanyCardCompany,
} from "@/components/admin/admin-company-card";
import { createClient } from "@/lib/supabase/server";

type SubscriptionStatus =
  | "trialing"
  | "active"
  | "expired"
  | "canceled"
  | "blocked";

type EffectiveStatus = SubscriptionStatus;

type Company = AdminCompanyCardCompany;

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
    redirect("/login?redirectTo=/admin/empresas");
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

function getDaysRemaining(value: string | null) {
  if (!value) return null;

  const now = new Date();
  const endDate = new Date(value);

  now.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);

  return Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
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

export default async function AdminCompaniesPage({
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
  const blockedCompanies = companies.filter(
    (company) => getEffectiveStatus(company) === "blocked",
  ).length;
  const proCompanies = companies.filter(
    (company) => company.plan_type === "pro",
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
      description: `${proCompanies} empresa(s) Pro`,
      icon: Crown,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
  ];

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <MenuziLogo size="md" />

                <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Empresas
                </span>
              </div>

              <h1 className="mt-5 text-3xl font-black tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-4xl">
                Gestão de empresas
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Controle planos, trials, assinaturas e bloqueios em cards mais
                limpos. As ações sensíveis foram organizadas em modais para
                reduzir poluição visual.
              </p>
            </div>

            <Link
              href="/admin"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Visão geral
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <MetricCard
                  key={stat.title}
                  title={stat.title}
                  value={stat.value}
                  description={stat.description}
                  icon={Icon}
                  color={stat.color}
                  bg={stat.bg}
                />
              );
            })}
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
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
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-xl font-black tracking-tight text-neutral-950 dark:text-neutral-50">
              Empresas cadastradas
            </h2>

            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Visual em boxes, semelhante a cards de aplicativos, com ações
              administrativas em modais.
            </p>
          </div>

          <div className="rounded-full bg-white px-4 py-2 text-xs font-medium text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-neutral-800">
            {filteredCompanies.length} de {totalCompanies} empresa(s)
          </div>
        </div>

        <form className="mb-5 rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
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

            <SelectFilter name="status" defaultValue={statusFilter} label="Status">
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
                href="/admin/empresas"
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
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {filteredCompanies.map((company) => (
              <AdminCompanyCard key={company.id} company={company} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  color,
  bg,
}: {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  color: string;
  bg: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 transition hover:-translate-y-0.5 hover:bg-white dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            {title}
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            {value}
          </h2>

          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-500">
            {description}
          </p>
        </div>

        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${bg}`}>
          <Icon className={`h-5 w-5 ${color}`} />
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
    <div className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${className}`}>
      <Icon className="h-4 w-4" />
      {text}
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
  children: ReactNode;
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

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-10 text-center dark:border-neutral-700 dark:bg-neutral-900">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 dark:bg-neutral-800">
        <Building2 className="h-6 w-6 text-neutral-400" />
      </div>

      <h3 className="mt-4 text-lg font-bold text-neutral-950 dark:text-neutral-50">
        {title}
      </h3>

      <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}
