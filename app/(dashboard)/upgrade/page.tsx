import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Crown,
  Gift,
  Lock,
  Package,
  ReceiptText,
  Rocket,
  ShieldCheck,
  Truck,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ContentCard } from "@/components/layout/content-card";
import { createClient } from "@/lib/supabase/server";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import { MENUZI_BILLING_PLANS } from "@/lib/asaas";

type Company = CompanyPlanData & {
  id: string;
  name: string | null;
  slug: string | null;
  whatsapp: string | null;
};

const basicFeatures = [
  "Mesas e comandas",
  "Clientes",
  "Cardápio e QR Code",
  "Pedidos no painel",
  "Financeiro básico",
  "Relatórios básicos",
  "Configurações da loja",
];

const proFeatures = [
  "Tudo do plano Básico",
  "Pedidos online pelo cardápio digital",
  "Cozinha / KDS",
  "Delivery com cálculo automático",
  "Estoque e ficha técnica",
  "Baixa automática de estoque",
  "Garçom mobile",
  "Programa de fidelidade futuramente",
  "WhatsApp integrado futuramente",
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
    `
    )
    .eq("id", companyId)
    .limit(1);

  return (companyData?.[0] || null) as Company | null;
}

function getStatusTitle(company: Company | null) {
  if (!company) return "Escolha o plano ideal para sua loja";

  const access = getCompanyPlanAccess(company);

  if (access.isBlocked) return "Sua empresa está bloqueada";
  if (access.isTrialExpired) return "Seu teste grátis terminou";
  if (access.isSubscriptionExpired) return "Sua assinatura expirou";
  if (access.subscriptionStatus === "canceled") {
    return "Sua assinatura foi cancelada";
  }

  if (access.isTrialActive) {
    return access.daysRemaining === 0
      ? "Seu teste grátis expira hoje"
      : `Seu teste grátis tem ${access.daysRemaining} dia(s) restante(s)`;
  }

  if (access.isSubscriptionActive) return "Sua assinatura está ativa";

  return "Ative um plano para continuar";
}

function getStatusDescription(company: Company | null) {
  if (!company) {
    return "Compare os recursos do Menuzi e escolha o plano ideal para continuar.";
  }

  const access = getCompanyPlanAccess(company);

  if (access.isBlocked) {
    return (
      access.blockedReason ||
      "O acesso desta empresa foi bloqueado. Regularize a assinatura para voltar a usar o Menuzi."
    );
  }

  if (access.isTrialActive) {
    return "Durante o teste grátis, os recursos Pro ficam liberados. Após o prazo, será necessário ativar um plano para continuar usando os recursos avançados.";
  }

  if (access.isSubscriptionActive) {
    return "Sua empresa está liberada para continuar usando o Menuzi. Você pode manter o plano atual ou escolher outro plano abaixo.";
  }

  return "Para continuar usando os recursos do Menuzi, escolha um plano e finalize a assinatura pelo checkout seguro do Asaas.";
}

function getBillingMessage(type: string | string[] | undefined) {
  const value = Array.isArray(type) ? type[0] : type;

  if (value === "success") {
    return {
      title: "Checkout iniciado",
      description:
        "Finalize o pagamento no Asaas. Assim que o pagamento for confirmado, o Menuzi libera automaticamente o acesso da sua empresa.",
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
        "Revise a configuração da API do Asaas e tente novamente. Se estiver em desenvolvimento, confirme as variáveis de ambiente.",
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
        description="Controle seu acesso ao Menuzi, acompanhe o teste grátis e assine o plano ideal para sua loja."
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

      <div className="mb-6 overflow-hidden rounded-3xl border border-orange-200 bg-orange-50 dark:border-orange-500/20 dark:bg-orange-500/10">
        <div className="relative p-6">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-orange-500/20 blur-3xl" />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-orange-600 ring-1 ring-orange-200 dark:bg-neutral-950 dark:text-orange-400 dark:ring-orange-500/20">
                {access?.isSubscriptionActive ? (
                  <CheckCircle2 className="h-6 w-6" />
                ) : (
                  <AlertTriangle className="h-6 w-6" />
                )}
              </div>

              <div>
                <h2 className="text-lg font-bold text-orange-900 dark:text-orange-200">
                  {getStatusTitle(company)}
                </h2>

                <p className="mt-1 max-w-3xl text-sm leading-6 text-orange-900/75 dark:text-orange-300">
                  {getStatusDescription(company)}
                </p>

                {company && (
                  <div className="mt-4 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-white px-3 py-1 font-semibold text-orange-700 ring-1 ring-orange-200 dark:bg-neutral-950 dark:text-orange-400 dark:ring-orange-500/20">
                      Loja: {company.name || "Sem nome"}
                    </span>

                    <span className="rounded-full bg-white px-3 py-1 font-semibold text-orange-700 ring-1 ring-orange-200 dark:bg-neutral-950 dark:text-orange-400 dark:ring-orange-500/20">
                      Plano atual:{" "}
                      {access?.planType === "pro" ? "Pro" : "Básico"}
                    </span>

                    <span className="rounded-full bg-white px-3 py-1 font-semibold text-orange-700 ring-1 ring-orange-200 dark:bg-neutral-950 dark:text-orange-400 dark:ring-orange-500/20">
                      Status: {access?.subscriptionStatus || "-"}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <Link
              href="/configuracoes"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-orange-200 bg-white px-4 text-sm font-semibold text-orange-700 transition hover:bg-orange-100 dark:border-orange-500/20 dark:bg-neutral-950 dark:text-orange-400 dark:hover:bg-orange-500/10"
            >
              Ver dados da loja
            </Link>
          </div>
        </div>
      </div>

      {company && (
        <div className="mb-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Início do teste
            </p>

            <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
              {formatDate(company.trial_starts_at)}
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Fim do teste
            </p>

            <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
              {formatDate(company.trial_ends_at)}
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Fim da assinatura
            </p>

            <p className="mt-2 font-semibold text-neutral-950 dark:text-neutral-50">
              {formatDate(company.subscription_ends_at)}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <ContentCard
          title="Plano Básico"
          description="Ideal para restaurantes que precisam controlar a operação principal sem automações avançadas."
        >
          <div className="space-y-6">
            <div className="rounded-3xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-950 dark:bg-neutral-800">
                    <ChefHat className="h-6 w-6 text-white" />
                  </div>

                  <div>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      Plano
                    </p>

                    <h2 className="text-2xl font-bold text-neutral-950 dark:text-neutral-50">
                      Básico
                    </h2>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-3xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
                    {formatMoney(MENUZI_BILLING_PLANS.basic.value)}
                  </p>

                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    por mês
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                Recursos essenciais para organizar atendimento, clientes,
                cardápio, pedidos no painel, financeiro e relatórios.
              </p>
            </div>

            <div className="space-y-3">
              {basicFeatures.map((feature) => (
                <div key={feature} className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />

                  <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    {feature}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-neutral-500 dark:text-neutral-400" />

                <div>
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Melhor para operação simples
                  </p>

                  <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    Recomendado para quem quer controlar a loja sem usar módulos
                    avançados como delivery automático, estoque, KDS e garçom
                    mobile.
                  </p>
                </div>
              </div>
            </div>

            <form action="/api/billing/asaas/create-subscription" method="POST">
              <input type="hidden" name="plan" value="basic" />

              <button
                type="submit"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-200 dark:hover:bg-neutral-900"
              >
                <Lock className="h-4 w-4" />
                Assinar Básico
              </button>
            </form>
          </div>
        </ContentCard>

        <ContentCard
          title="Plano Pro"
          description="Para operações que precisam de automação, cozinha, delivery, estoque e pedidos online."
          className="border-orange-200 dark:border-orange-500/20"
        >
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
              <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-orange-500/20 blur-3xl" />

              <div className="relative flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500">
                    <Crown className="h-6 w-6 text-white" />
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm text-orange-700 dark:text-orange-400">
                        Plano
                      </p>

                      <span className="rounded-full bg-orange-500 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                        Recomendado
                      </span>
                    </div>

                    <h2 className="text-2xl font-bold text-orange-700 dark:text-orange-400">
                      Pro
                    </h2>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-3xl font-bold tracking-tight text-orange-700 dark:text-orange-400">
                    {formatMoney(MENUZI_BILLING_PLANS.pro.value)}
                  </p>

                  <p className="text-xs font-medium text-orange-700/70 dark:text-orange-300">
                    por mês
                  </p>
                </div>
              </div>

              <p className="relative mt-4 text-sm leading-6 text-orange-800/80 dark:text-orange-300">
                Libera todos os módulos do Menuzi e prepara o restaurante para
                operar cardápio digital, pedidos, cozinha, estoque e delivery em
                um fluxo mais automatizado.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FeatureCard icon={Zap} label="PDV completo" />
              <FeatureCard icon={Rocket} label="Pedidos automáticos" />
              <FeatureCard icon={Truck} label="Delivery" />
              <FeatureCard icon={Gift} label="Fidelidade" />
              <FeatureCard icon={Package} label="Estoque e ficha técnica" />
              <FeatureCard icon={ReceiptText} label="Recibo e KDS" />
            </div>

            <div className="space-y-3">
              {proFeatures.map((feature) => (
                <div key={feature} className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />

                  <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    {feature}
                  </span>
                </div>
              ))}
            </div>

            <form action="/api/billing/asaas/create-subscription" method="POST">
              <input type="hidden" name="plan" value="pro" />

              <button
                type="submit"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                <Crown className="h-4 w-4" />
                Assinar Pro
              </button>
            </form>
          </div>
        </ContentCard>
      </div>

      <div className="mt-6">
        <ContentCard
          title="Como a ativação funciona?"
          description="A assinatura é iniciada pelo checkout seguro do Asaas. Depois da confirmação do pagamento, o Menuzi libera automaticamente o acesso da empresa."
        >
          <div className="grid gap-4 md:grid-cols-3">
            <StepCard
              title="1. Escolha o plano"
              description="O restaurante escolhe se quer seguir no Básico ou no Pro."
            />

            <StepCard
              title="2. Finalize no Asaas"
              description="O cliente é redirecionado para o checkout do Asaas e conclui a assinatura."
            />

            <StepCard
              title="3. Liberação automática"
              description="Quando o webhook confirmar o pagamento, o sistema libera mais 30 dias de acesso."
            />
          </div>
        </ContentCard>
      </div>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  label,
}: {
  icon: LucideIcon;
  label: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <Icon className="h-5 w-5 text-orange-500" />

      <p className="mt-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
        {label}
      </p>
    </div>
  );
}

function StepCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
        {title}
      </p>

      <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}