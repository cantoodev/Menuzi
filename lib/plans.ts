import type { PlanAccess } from "@/lib/plan";

export type PlanType = "basic" | "pro";

export const BASIC_PLAN_ROUTES = [
  "/dashboard",
  "/mesas",
  "/clientes",
  "/cardapio",
  "/pedidos",
  "/financeiro",
  "/relatorios",
  "/configuracoes",
  "/upgrade",
];

export const PRO_ONLY_ROUTES = [
  "/vendas",
  "/cozinha",
  "/delivery",
  "/fidelidade",
  "/estoque",
  "/whatsapp",
  "/garcom",
];

export const WHATSAPP_MONTHLY_MESSAGE_LIMITS: Record<PlanType, number> = {
  basic: 0,
  pro: 1000,
};

export const WHATSAPP_PRO_REQUIRED_MESSAGE =
  "WhatsApp integrado disponível apenas para empresas com plano Pro ativo. Durante o teste grátis, os demais recursos Pro ficam liberados, mas o WhatsApp exige assinatura ativa.";

export function canAccessRoute(
  plan: PlanType | null | undefined,
  pathname: string,
) {
  if (plan === "pro") return true;

  return BASIC_PLAN_ROUTES.some((route) => {
    return pathname === route || pathname.startsWith(`${route}/`);
  });
}

export function isProOnlyRoute(pathname: string) {
  return PRO_ONLY_ROUTES.some((route) => {
    return pathname === route || pathname.startsWith(`${route}/`);
  });
}

export function getPlanLabel(plan: PlanType | null | undefined) {
  if (plan === "pro") return "Pro";

  return "Básico";
}

export function getPlanAccessLabel(plan: PlanType | null | undefined) {
  if (plan === "pro") return "Acesso Pro";

  return "Acesso Básico";
}

export function canUseWhatsAppAutomation(
  access: Pick<PlanAccess, "planType" | "isSubscriptionActive" | "isBlocked">,
) {
  return (
    !access.isBlocked &&
    access.planType === "pro" &&
    access.isSubscriptionActive
  );
}

export function getWhatsAppMonthlyMessageLimit(
  access: Pick<PlanAccess, "planType" | "isSubscriptionActive" | "isBlocked">,
) {
  if (!canUseWhatsAppAutomation(access)) {
    return WHATSAPP_MONTHLY_MESSAGE_LIMITS.basic;
  }

  return WHATSAPP_MONTHLY_MESSAGE_LIMITS.pro;
}
