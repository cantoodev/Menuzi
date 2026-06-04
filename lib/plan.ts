export type PlanType = "basic" | "pro";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "expired"
  | "canceled"
  | "blocked";

export type CompanyPlanData = {
  plan_type: string | null;
  subscription_status: string | null;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  blocked_at: string | null;
  blocked_reason: string | null;
};

export type PlanAccess = {
  planType: PlanType;
  subscriptionStatus: SubscriptionStatus;
  isTrialing: boolean;
  isTrialActive: boolean;
  isTrialExpired: boolean;
  daysRemaining: number;
  hasProAccess: boolean;
  isBlocked: boolean;
  blockedReason: string | null;
};

function normalizePlanType(value: string | null): PlanType {
  const normalizedValue = String(value || "basic")
    .trim()
    .toLowerCase();

  if (normalizedValue === "pro") return "pro";

  return "basic";
}

function normalizeSubscriptionStatus(
  value: string | null
): SubscriptionStatus {
  const normalizedValue = String(value || "expired")
    .trim()
    .toLowerCase();

  if (
    normalizedValue === "trialing" ||
    normalizedValue === "active" ||
    normalizedValue === "expired" ||
    normalizedValue === "canceled" ||
    normalizedValue === "blocked"
  ) {
    return normalizedValue;
  }

  return "expired";
}

export function getCompanyPlanAccess(company: CompanyPlanData): PlanAccess {
  const now = new Date();

  const planType = normalizePlanType(company.plan_type);

  const subscriptionStatus = normalizeSubscriptionStatus(
    company.subscription_status
  );

  const trialEndsAt = company.trial_ends_at
    ? new Date(company.trial_ends_at)
    : null;

  const subscriptionEndsAt = company.subscription_ends_at
    ? new Date(company.subscription_ends_at)
    : null;

  const isBlocked = subscriptionStatus === "blocked";
  const isTrialing = subscriptionStatus === "trialing";

  const isTrialActive =
    isTrialing && !!trialEndsAt && trialEndsAt.getTime() >= now.getTime();

  const isTrialExpired =
    isTrialing && !!trialEndsAt && trialEndsAt.getTime() < now.getTime();

  const activeSubscriptionStillValid =
    subscriptionStatus === "active" &&
    (!subscriptionEndsAt || subscriptionEndsAt.getTime() >= now.getTime());

  const daysRemaining =
    isTrialActive && trialEndsAt
      ? Math.max(
          Math.ceil(
            (trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
          ),
          0
        )
      : 0;

  const hasProAccess =
    !isBlocked &&
    ((planType === "pro" && activeSubscriptionStillValid) || isTrialActive);

  return {
    planType,
    subscriptionStatus,
    isTrialing,
    isTrialActive,
    isTrialExpired,
    daysRemaining,
    hasProAccess,
    isBlocked,
    blockedReason: company.blocked_reason,
  };
}

export function canAccessProFeature(company: CompanyPlanData) {
  return getCompanyPlanAccess(company).hasProAccess;
}

export function getPlanBadgeLabel(access: PlanAccess) {
  if (access.isBlocked) return "Bloqueado";
  if (access.isTrialActive) return `Trial · ${access.daysRemaining} dia(s)`;
  if (access.isTrialExpired) return "Trial expirado";
  if (access.subscriptionStatus === "active") return "Plano ativo";
  if (access.subscriptionStatus === "canceled") return "Cancelado";
  if (access.subscriptionStatus === "expired") return "Expirado";

  return "Plano";
}