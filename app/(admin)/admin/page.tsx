import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Crown,
  MessageCircle,
  ShieldCheck,
  Timer,
  XCircle,
  type LucideIcon,
} from "lucide-react";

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
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  subscription_status: SubscriptionStatus | null;
  plan_type: PlanType | null;
  blocked_at: string | null;
  blocked_reason: string | null;
  onboarding_completed: boolean | null;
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

function formatDateTime(value: string | null) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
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

function getStatusLabel(status: EffectiveStatus) {
  if (status === "active") return "Ativa";
  if (status === "blocked") return "Bloqueada";
  if (status === "canceled") return "Cancelada";
  if (status === "expired") return "Expirada";
  if (status === "trialing") return "Teste ativo";

  return "Sem status";
}

function getStatusClass(status: EffectiveStatus) {
  if (status === "active") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "trialing") {
    return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
  }

  if (status === "blocked" || status === "expired" || status === "canceled") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  return "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300";
}

function getLastCreatedCompanies(companies: Company[]) {
  return [...companies]
    .sort((a, b) => {
      const dateA = new Date(a.trial_starts_at || 0).getTime();
      const dateB = new Date(b.trial_starts_at || 0).getTime();

      return dateB - dateA;
    })
    .slice(0, 5);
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

  const totalCompanies = companies.length;
  const activeTrials = companies.filter(
    (company) => getEffectiveStatus(company) === "trialing",
  ).length;
  const activeSubscriptions = companies.filter(
    (company) => getEffectiveStatus(company) === "active",
  ).length;
  const expiredCompanies = companies.filter(
    (company) => getEffectiveStatus(company) === "expired",
  ).length;
  const blockedCompanies = companies.filter(
    (company) => getEffectiveStatus(company) === "blocked",
  ).length;
  const proCompanies = companies.filter(
    (company) => company.plan_type === "pro",
  ).length;
  const pendingOnboarding = companies.filter(
    (company) => company.onboarding_completed !== true,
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

  const recentCompanies = getLastCreatedCompanies(companies);

  const stats = [
    {
      title: "Empresas",
      value: String(totalCompanies),
      description: "Contas cadastradas",
      icon: Building2,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-50 dark:bg-orange-500/10",
    },
    {
      title: "Trials ativos",
      value: String(activeTrials),
      description: "Em teste gratuito",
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

  const alerts = [
    expiringSoon > 0
      ? {
          title: "Vencendo em breve",
          description: `${expiringSoon} empresa(s) vencem em até 3 dias.`,
          icon: AlertTriangle,
          className:
            "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400",
        }
      : null,
    expiredCompanies > 0
      ? {
          title: "Empresas expiradas",
          description: `${expiredCompanies} empresa(s) precisam de atenção.`,
          icon: XCircle,
          className:
            "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400",
        }
      : null,
    blockedCompanies > 0
      ? {
          title: "Empresas bloqueadas",
          description: `${blockedCompanies} empresa(s) bloqueadas no sistema.`,
          icon: ShieldCheck,
          className:
            "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400",
        }
      : null,
    pendingOnboarding > 0
      ? {
          title: "Onboarding pendente",
          description: `${pendingOnboarding} empresa(s) ainda não concluíram o onboarding.`,
          icon: Clock,
          className:
            "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400",
        }
      : null,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-neutral-100 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <section className="border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                Administrativo
              </span>

              <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                Visão geral
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Acompanhe os principais indicadores do Menuzi e acesse as áreas
                administrativas de empresas, assinaturas, WhatsApp e suporte.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin/empresas"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Gerenciar empresas
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                Voltar ao painel
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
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

        <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <SectionCard
              title="Alertas operacionais"
              description="Itens que exigem atenção do administrador."
            >
              {alerts.length === 0 ? (
                <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-sm font-medium text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400">
                  Nenhum alerta crítico no momento.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {alerts.map((alert) => {
                    const currentAlert = alert as {
                      title: string;
                      description: string;
                      icon: LucideIcon;
                      className: string;
                    };
                    const Icon = currentAlert.icon;

                    return (
                      <div
                        key={currentAlert.title}
                        className={`rounded-2xl border p-4 ${currentAlert.className}`}
                      >
                        <p className="flex items-center gap-2 text-sm font-bold">
                          <Icon className="h-4 w-4" />
                          {currentAlert.title}
                        </p>

                        <p className="mt-1 text-sm opacity-80">
                          {currentAlert.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Empresas recentes"
              description="Últimas contas criadas no Menuzi."
              action={
                <Link
                  href="/admin/empresas"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  Ver todas
                  <ArrowRight className="h-4 w-4" />
                </Link>
              }
            >
              {recentCompanies.length === 0 ? (
                <EmptyState
                  title="Nenhuma empresa cadastrada"
                  description="As empresas criadas no cadastro aparecerão aqui."
                />
              ) : (
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {recentCompanies.map((company) => {
                    const status = getEffectiveStatus(company);

                    return (
                      <div
                        key={company.id}
                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/admin/empresas/${company.id}`}
                              className="font-semibold text-neutral-950 transition hover:text-orange-600 dark:text-neutral-50 dark:hover:text-orange-400"
                            >
                              {company.name}
                            </Link>

                            <Badge className={getStatusClass(status)}>
                              {getStatusLabel(status)}
                            </Badge>
                          </div>

                          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {company.slug || "Sem slug"} · Plano {company.plan_type === "pro" ? "Pro" : "Básico"}
                          </p>
                        </div>

                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          Criada em {formatDateTime(company.trial_starts_at)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          </div>

          <div className="space-y-6">
            <SectionCard title="Atalhos rápidos">
              <div className="space-y-3">
                <QuickLink
                  href="/admin/empresas"
                  icon={Building2}
                  title="Empresas"
                  description="Buscar, filtrar e gerenciar planos."
                />

                <QuickLink
                  href="/admin/whatsapp"
                  icon={MessageCircle}
                  title="WhatsApp"
                  description="Próxima etapa: integrações e logs."
                  disabled
                />

                <QuickLink
                  href="/admin/assinaturas"
                  icon={Crown}
                  title="Assinaturas"
                  description="Organização comercial futura."
                  disabled
                />

                <QuickLink
                  href="/admin/logs"
                  icon={BarChart3}
                  title="Logs"
                  description="Auditoria e suporte futuro."
                  disabled
                />
              </div>
            </SectionCard>

            <SectionCard title="Resumo de planos">
              <div className="space-y-3 text-sm">
                <Row label="Empresas Pro" value={String(proCompanies)} />
                <Row label="Trials ativos" value={String(activeTrials)} />
                <Row label="Assinaturas ativas" value={String(activeSubscriptions)} />
                <Row label="Bloqueadas" value={String(blockedCompanies)} />
              </div>
            </SectionCard>
          </div>
        </div>
      </section>
    </main>
  );
}

function SectionCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-neutral-950 dark:text-neutral-50">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              {description}
            </p>
          )}
        </div>

        {action}
      </div>

      {children}
    </section>
  );
}

function QuickLink({
  href,
  icon: Icon,
  title,
  description,
  disabled = false,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
  disabled?: boolean;
}) {
  const className = `flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 transition dark:border-neutral-800 dark:bg-neutral-950 ${
    disabled
      ? "cursor-not-allowed opacity-60"
      : "hover:border-orange-200 hover:bg-orange-50 dark:hover:border-orange-500/20 dark:hover:bg-orange-500/10"
  }`;

  const content = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-orange-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-orange-400 dark:ring-neutral-800">
        <Icon className="h-5 w-5" />
      </span>

      <span className="min-w-0">
        <span className="block text-sm font-bold text-neutral-950 dark:text-neutral-50">
          {title}
        </span>

        <span className="mt-0.5 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
          {description}
        </span>
      </span>
    </>
  );

  if (disabled) {
    return (
      <div className={className} aria-disabled="true">
        {content}
      </div>
    );
  }

  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

function Badge({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${className}`}>
      {children}
    </span>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-neutral-50 px-3 py-2 dark:bg-neutral-950">
      <span className="text-neutral-500 dark:text-neutral-400">{label}</span>
      <span className="font-semibold text-neutral-950 dark:text-neutral-50">
        {value}
      </span>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-8 text-center dark:border-neutral-700 dark:bg-neutral-950">
      <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
        {title}
      </p>

      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}
