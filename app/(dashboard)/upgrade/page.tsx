import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Crown,
  Gift,
  Lock,
  MessageCircle,
  Package,
  ReceiptText,
  Rocket,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { createClient } from "@/lib/supabase/server";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import { MENUZI_BILLING_PLANS } from "@/lib/asaas";

type Company = CompanyPlanData & {
  id: string;
  name: string | null;
  slug: string | null;
  whatsapp: string | null;
};

type PlanFeature = {
  label: string;
  highlight?: boolean;
};

const basicFeatures: PlanFeature[] = [
  { label: "Mesas e comandas" },
  { label: "Clientes" },
  { label: "Cardápio e QR Code" },
  { label: "Pedidos no painel" },
  { label: "Financeiro básico" },
  { label: "Relatórios básicos" },
  { label: "Configurações da loja" },
];

const proFeatures: PlanFeature[] = [
  { label: "Tudo do plano Básico" },
  { label: "Pedidos online pelo cardápio digital" },
  { label: "Cozinha / KDS" },
  { label: "Delivery com cálculo automático" },
  { label: "Estoque e ficha técnica" },
  { label: "Baixa automática de estoque" },
  { label: "Garçom mobile" },
  { label: "WhatsApp integrado para notificações de pedidos", highlight: true },
  { label: "Programa de fidelidade" },
];

const proHighlights = [
  { icon: ShoppingCart, label: "PDV completo" },
  { icon: Rocket, label: "Pedidos online" },
  { icon: Truck, label: "Delivery" },
  { icon: MessageCircle, label: "WhatsApp integrado" },
  { icon: Package, label: "Estoque" },
  { icon: ReceiptText, label: "KDS e recibos" },
];

function formatDate(value: string | null) {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatMoney(value: number) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

async function getCurrentCompany() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profileData } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .limit(1);

  const companyId = profileData?.[0]?.company_id;

  if (!companyId) return null;

  const { data: companyData } = await supabase
    .from("companies")
    .select(
      `
      id,
      name,
      slug,
      whatsapp,
      plan_type,
      subscription_status,
      trial_starts_at,
      trial_ends_at,
      subscription_ends_at,
      blocked_at,
      blocked_reason
    `,
    )
    .eq("id", companyId)
    .limit(1);

  return (companyData?.[0] || null) as Company | null;
}

function getStatusTitle(company: Company | null) {
  if (!company) return "Escolha o plano ideal para sua loja";

  const access = getCompanyPlanAccess(company);

  if (access.isBlocked) return "Empresa bloqueada";
  if (access.isTrialExpired) return "Teste grátis encerrado";
  if (access.isSubscriptionExpired) return "Assinatura expirada";
  if (access.subscriptionStatus === "canceled") return "Assinatura cancelada";

  if (access.isTrialActive) {
    return access.daysRemaining === 0
      ? "Teste grátis expira hoje"
      : `Teste grátis · ${access.daysRemaining} dia(s) restante(s)`;
  }

  if (access.isSubscriptionActive) return "Assinatura ativa";

  return "Ative um plano para continuar";
}

function getStatusDescription(company: Company | null) {
  if (!company) {
    return "Compare os planos e escolha o melhor caminho para continuar usando o Menuzi.";
  }

  const access = getCompanyPlanAccess(company);

  if (access.isBlocked) {
    return (
      access.blockedReason ||
      "Regularize a assinatura para voltar a usar os recursos do Menuzi."
    );
  }

  if (access.isTrialActive) {
    return "Durante o teste grátis, os recursos Pro ficam liberados para a empresa.";
  }

  if (access.isSubscriptionActive) {
    return "Sua empresa está liberada para continuar usando o Menuzi.";
  }

  return "Escolha um plano e finalize a assinatura pelo checkout seguro do Asaas.";
}

function getBillingMessage(type: string | string[] | undefined) {
  const value = Array.isArray(type) ? type[0] : type;

  if (value === "success") {
    return {
      title: "Checkout iniciado",
      description:
        "Finalize o pagamento no Asaas. Assim que confirmado, o Menuzi libera automaticamente o acesso da empresa.",
      className:
        "border-green-200 bg-green-50 text-green-800 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-300",
    };
  }

  if (value === "cancelled") {
    return {
      title: "Checkout cancelado",
      description: "Você pode escolher um plano novamente quando quiser.",
      className:
        "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300",
    };
  }

  if (value === "expired") {
    return {
      title: "Checkout expirado",
      description: "O link de pagamento expirou. Gere um novo checkout abaixo.",
      className:
        "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300",
    };
  }

  if (value === "invalid_plan") {
    return {
      title: "Plano inválido",
      description: "Escolha um plano válido para continuar.",
      className:
        "border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300",
    };
  }

  if (value === "company_not_found") {
    return {
      title: "Empresa não encontrada",
      description:
        "Não foi possível localizar a empresa vinculada ao seu usuário.",
      className:
        "border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300",
    };
  }

  if (value === "error") {
    return {
      title: "Não foi possível iniciar a assinatura",
      description:
        "Revise a configuração da API do Asaas e tente novamente.",
      className:
        "border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300",
    };
  }

  return null;
}

export default async function UpgradePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const company = await getCurrentCompany();
  const access = company ? getCompanyPlanAccess(company) : null;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const billingMessage = getBillingMessage(resolvedSearchParams.billing);

  return (
    <div>
      <PageHeader
        title="Planos e assinatura"
        description="Escolha o plano ideal para sua operação no Menuzi."
      />

      {billingMessage && (
        <div
          className={`mb-6 rounded-3xl border p-5 ${billingMessage.className}`}
        >
          <p className="text-sm font-bold">{billingMessage.title}</p>
          <p className="mt-1 text-sm leading-6 opacity-90">
            {billingMessage.description}
          </p>
        </div>
      )}

      <section className="relative overflow-hidden rounded-[2rem] border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-950 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(120,120,120,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(120,120,120,0.08)_1px,transparent_1px)] bg-[size:56px_56px] opacity-60" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-orange-100/70 via-orange-50/30 to-transparent dark:from-orange-500/10 dark:via-orange-500/5" />
        <div className="pointer-events-none absolute -left-20 top-20 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 top-10 h-72 w-72 rounded-full bg-orange-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-700 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400">
              <Sparkles className="h-3.5 w-3.5" />
              Menuzi Pro com WhatsApp integrado
            </span>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50 sm:text-4xl">
              Escolha seu plano
            </h1>

            <p className="mt-3 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              Comece com o essencial ou libere automações avançadas para pedidos,
              cozinha, delivery, estoque e atendimento pelo WhatsApp.
            </p>

            <div className="mt-6 inline-flex rounded-2xl border border-neutral-200 bg-neutral-50 p-1 dark:border-neutral-800 dark:bg-neutral-900">
              <span className="rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white dark:bg-neutral-50 dark:text-neutral-950">
                Mensal
              </span>

              <span className="px-4 py-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Anual futuramente
              </span>
            </div>
          </div>

          {company && (
            <StatusCard
              title={getStatusTitle(company)}
              description={getStatusDescription(company)}
              storeName={company.name || "Sem nome"}
              planLabel={access?.planType === "pro" ? "Pro" : "Básico"}
              statusLabel={access?.subscriptionStatus || "-"}
              trialEndsAt={company.trial_ends_at}
              subscriptionEndsAt={company.subscription_ends_at}
              active={Boolean(access?.hasProAccess)}
            />
          )}

          <div className="mt-8 grid gap-5 lg:grid-cols-2 lg:items-stretch">
            <PlanCard
              name="Básico"
              description="Para restaurantes que precisam organizar a operação principal."
              price={MENUZI_BILLING_PLANS.basic.value}
              icon={ChefHat}
              features={basicFeatures}
              plan="basic"
              buttonLabel="Assinar Básico"
              current={access?.planType === "basic" && !access?.hasProAccess}
            />

            <PlanCard
              name="Pro"
              description="Para restaurantes que querem automação, delivery, estoque e WhatsApp."
              price={MENUZI_BILLING_PLANS.pro.value}
              icon={Crown}
              features={proFeatures}
              plan="pro"
              buttonLabel="Assinar Pro"
              recommended
              current={Boolean(access?.hasProAccess)}
            />
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {proHighlights.map((item) => (
              <MiniFeatureCard
                key={item.label}
                icon={item.icon}
                label={item.label}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function StatusCard({
  title,
  description,
  storeName,
  planLabel,
  statusLabel,
  trialEndsAt,
  subscriptionEndsAt,
  active,
}: {
  title: string;
  description: string;
  storeName: string;
  planLabel: string;
  statusLabel: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  active: boolean;
}) {
  return (
    <div className="mt-8 rounded-3xl border border-neutral-200 bg-white/85 p-4 shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/80">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${
              active
                ? "bg-green-50 text-green-600 ring-green-200 dark:bg-green-500/10 dark:text-green-400 dark:ring-green-500/20"
                : "bg-orange-50 text-orange-600 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20"
            }`}
          >
            {active ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>

          <div>
            <p className="text-sm font-bold text-neutral-950 dark:text-neutral-50">
              {title}
            </p>

            <p className="mt-1 max-w-2xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
              {description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <StatusPill label={`Loja: ${storeName}`} />
          <StatusPill label={`Plano: ${planLabel}`} />
          <StatusPill label={`Assinatura: ${formatDate(subscriptionEndsAt)}`} />
        </div>
      </div>
    </div>
  );
}

function StatusPill({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-semibold text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
      {label}
    </span>
  );
}

function PlanCard({
  name,
  description,
  price,
  icon: Icon,
  features,
  plan,
  buttonLabel,
  recommended = false,
  current = false,
}: {
  name: string;
  description: string;
  price: number;
  icon: LucideIcon;
  features: PlanFeature[];
  plan: "basic" | "pro";
  buttonLabel: string;
  recommended?: boolean;
  current?: boolean;
}) {
  return (
    <div
      className={`relative flex h-full flex-col overflow-hidden rounded-3xl border bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:bg-neutral-950 ${
        recommended
          ? "border-orange-300 shadow-orange-500/10 ring-4 ring-orange-500/10 dark:border-orange-500/30 dark:ring-orange-500/10"
          : "border-neutral-200 dark:border-neutral-800"
      }`}
    >
      {recommended && (
        <div className="absolute inset-x-0 top-0 bg-orange-500 py-1 text-center text-[11px] font-bold uppercase tracking-wide text-white">
          Recomendado para você
        </div>
      )}

      <div className={recommended ? "pt-5" : ""}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                recommended
                  ? "bg-orange-500 text-white"
                  : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
              }`}
            >
              <Icon className="h-5 w-5" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-neutral-950 dark:text-neutral-50">
                  {name}
                </h2>

                {current && (
                  <span className="rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-green-700 dark:bg-green-500/10 dark:text-green-400">
                    Atual
                  </span>
                )}
              </div>

              <p className="mt-1 text-sm leading-5 text-neutral-500 dark:text-neutral-400">
                {description}
              </p>
            </div>
          </div>
        </div>

        {recommended && (
          <div className="mt-5 rounded-2xl border border-green-200 bg-green-50 p-3 dark:border-green-500/20 dark:bg-green-500/10">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-green-600 dark:text-green-400" />

              <p className="text-sm font-bold text-green-700 dark:text-green-400">
                WhatsApp integrado incluso
              </p>
            </div>

            <p className="mt-1 text-xs leading-5 text-green-700/80 dark:text-green-300">
              Notificações automáticas de pedidos direto pelo Menuzi.
            </p>
          </div>
        )}

        <div className="mt-6 border-t border-neutral-200 pt-5 dark:border-neutral-800">
          <p className="text-4xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            {formatMoney(price)}
            <span className="ml-1 text-sm font-medium text-neutral-500 dark:text-neutral-400">
              /mês
            </span>
          </p>
        </div>

        <div className="mt-6">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
            Incluso
          </p>

          <div className="space-y-3">
            {features.map((feature) => (
              <div key={feature.label} className="flex items-start gap-3">
                <CheckCircle2
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    feature.highlight
                      ? "text-green-500"
                      : "text-blue-500 dark:text-blue-400"
                  }`}
                />

                <span
                  className={`text-sm leading-5 ${
                    feature.highlight
                      ? "font-bold text-green-700 dark:text-green-400"
                      : "font-medium text-neutral-700 dark:text-neutral-300"
                  }`}
                >
                  {feature.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <form
        action="/api/billing/asaas/create-subscription"
        method="POST"
        className="mt-auto pt-6"
      >
        <input type="hidden" name="plan" value={plan} />

        <button
          type="submit"
          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${
            recommended
              ? "bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-orange-500 dark:hover:bg-orange-600"
              : "border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-200 dark:hover:bg-neutral-900"
          }`}
        >
          {recommended ? <Crown className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          {buttonLabel}
        </button>
      </form>
    </div>
  );
}

function MiniFeatureCard({
  icon: Icon,
  label,
}: {
  icon: LucideIcon;
  label: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white/85 p-3 text-center shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/80">
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400">
        <Icon className="h-4 w-4" />
      </div>

      <p className="mt-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
        {label}
      </p>
    </div>
  );
}
