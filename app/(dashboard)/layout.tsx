import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { DashboardSidebarShell } from "@/components/layout/dashboard-sidebar";
import { PlanGuard } from "@/components/layout/plan-guard";
import { SessionTimeoutProvider } from "@/components/auth/session-timeout-provider";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import { getPlanAccessLabel, type PlanType } from "@/lib/plans";
import { HelpWidget } from "@/components/help/help-widget";

type CompanySubscription = CompanyPlanData & {
  name: string;
  onboarding_completed: boolean | null;
};

function getSubscriptionMessage(company: CompanySubscription | null) {
  if (!company) return null;

  const access = getCompanyPlanAccess(company);

  if (access.isBlocked) {
    return {
      type: "blocked",
      iconName: "danger" as const,
      title: "Empresa bloqueada",
      description:
        access.blockedReason ||
        "O acesso desta empresa foi bloqueado. Entre em contato com o suporte do Menuzi para regularizar a situação.",
      className:
        "border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300",
      iconClassName: "text-red-600 dark:text-red-400",
    };
  }

  if (access.isSubscriptionExpired) {
    return {
      type: "expired",
      iconName: "danger" as const,
      title: "Assinatura expirada",
      description:
        "A assinatura desta empresa venceu. Renove o plano para continuar usando os recursos avançados do Menuzi.",
      className:
        "border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300",
      iconClassName: "text-red-600 dark:text-red-400",
    };
  }

  if (access.subscriptionStatus === "active") {
    if (
      access.subscriptionDaysRemaining !== null &&
      access.subscriptionDaysRemaining <= 3
    ) {
      return {
        type: "active-warning",
        iconName: "warning" as const,
        title:
          access.subscriptionDaysRemaining === 0
            ? "Sua assinatura vence hoje"
            : `Sua assinatura vence em ${access.subscriptionDaysRemaining} dia(s)`,
        description:
          "Renove o plano para manter o acesso aos recursos do Menuzi sem interrupções.",
        className:
          "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300",
        iconClassName: "text-orange-600 dark:text-orange-400",
      };
    }

    return {
      type: "success",
      iconName: "success" as const,
      title: "Assinatura ativa",
      description:
        "Sua empresa está com acesso liberado ao Menuzi. Continue utilizando os recursos normalmente.",
      className:
        "border-green-200 bg-green-50 text-green-800 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-300",
      iconClassName: "text-green-600 dark:text-green-400",
    };
  }

  if (access.subscriptionStatus === "canceled") {
    return {
      type: "canceled",
      iconName: "danger" as const,
      title: "Empresa cancelada",
      description:
        "O acesso desta empresa foi cancelado. Entre em contato com o suporte do Menuzi para regularizar a situação.",
      className:
        "border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300",
      iconClassName: "text-red-600 dark:text-red-400",
    };
  }

  if (access.isTrialExpired || access.subscriptionStatus === "expired") {
    return {
      type: "expired",
      iconName: "danger" as const,
      title: "Teste grátis expirado",
      description:
        "O período de teste gratuito terminou. Para continuar usando os recursos Pro do Menuzi, será necessário ativar uma assinatura.",
      className:
        "border-red-200 bg-red-50 text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300",
      iconClassName: "text-red-600 dark:text-red-400",
    };
  }

  if (access.isTrialActive && access.daysRemaining <= 3) {
    return {
      type: "trial-warning",
      iconName: "warning" as const,
      title:
        access.daysRemaining === 0
          ? "Seu teste grátis expira hoje"
          : `Seu teste grátis expira em ${access.daysRemaining} dia(s)`,
      description:
        "Após o fim do período de teste, será necessário assinar um plano para continuar utilizando os recursos Pro.",
      className:
        "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/20 dark:bg-orange-500/10 dark:text-orange-300",
      iconClassName: "text-orange-600 dark:text-orange-400",
    };
  }

  if (access.isTrialActive) {
    return {
      type: "trial",
      iconName: "trial" as const,
      title: `Teste grátis ativo — ${access.daysRemaining} dia(s) restante(s)`,
      description:
        "Durante o período gratuito, os recursos Pro do Menuzi estão liberados.",
      className:
        "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300",
      iconClassName: "text-blue-600 dark:text-blue-400",
    };
  }

  return null;
}

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .limit(1);

  const companyId = profileData?.[0]?.company_id;

  if (!companyId) {
    redirect("/login");
  }

  const { data: companyData } = await supabase
    .from("companies")
    .select(
      `
      name,
      plan_type,
      subscription_status,
      trial_starts_at,
      trial_ends_at,
      subscription_ends_at,
      blocked_at,
      blocked_reason,
      onboarding_completed
    `,
    )
    .eq("id", companyId)
    .limit(1);

  const company = (companyData?.[0] || null) as CompanySubscription | null;

  if (!company) {
    redirect("/login");
  }

  if (company.onboarding_completed !== true) {
    redirect("/onboarding");
  }

  const access = getCompanyPlanAccess(company);
  const effectivePlanType: PlanType = access.hasProAccess ? "pro" : "basic";
  const planLabel = getPlanAccessLabel(effectivePlanType);
  const subscriptionMessage = getSubscriptionMessage(company);

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
      <SessionTimeoutProvider />

      <DashboardSidebarShell
        companyId={companyId}
        subscriptionMessage={subscriptionMessage}
        planType={effectivePlanType}
        planLabel={planLabel}
        header={
          <DashboardHeader
            planType={effectivePlanType}
            planLabel={planLabel}
          />
        }
      >
        <PlanGuard planType={effectivePlanType} companyPlan={company}>
          {children}
          <HelpWidget />
        </PlanGuard>
      </DashboardSidebarShell>
    </div>
  );
}