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

export function canAccessRoute(
  plan: PlanType | null | undefined,
  pathname: string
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
