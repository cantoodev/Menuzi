export type MenuziBillingPlan = "basic" | "pro";

export type MenuziPlanConfig = {
  type: MenuziBillingPlan;
  name: string;
  description: string;
  value: number;
};

export const MENUZI_BILLING_PLANS: Record<MenuziBillingPlan, MenuziPlanConfig> = {
  basic: {
    type: "basic",
    name: "Menuzi Básico",
    description: "Assinatura mensal do plano Básico do Menuzi.",
    value: 29.9,
  },
  pro: {
    type: "pro",
    name: "Menuzi Pro",
    description: "Assinatura mensal do plano Pro do Menuzi.",
    value: 49.9,
  },
};

export function getMenuziBillingPlan(plan: string | null | undefined) {
  const normalizedPlan = String(plan || "").trim().toLowerCase();

  if (normalizedPlan === "basic" || normalizedPlan === "pro") {
    return MENUZI_BILLING_PLANS[normalizedPlan];
  }

  return null;
}

export function getAsaasBaseUrl() {
  const environment = String(process.env.ASAAS_ENVIRONMENT || "sandbox")
    .trim()
    .toLowerCase();

  if (environment === "production") {
    return "https://api.asaas.com/v3";
  }

  return "https://api-sandbox.asaas.com/v3";
}

export function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}` ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

type AsaasRequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  cache?: RequestCache;
};

export async function asaasRequest<T>(
  path: string,
  options: AsaasRequestOptions = {}
): Promise<T> {
  const apiKey = process.env.ASAAS_API_KEY;

  if (!apiKey) {
    throw new Error("ASAAS_API_KEY não configurada.");
  }

  const response = await fetch(`${getAsaasBaseUrl()}${path}`, {
    method: options.method || "GET",
    cache: options.cache || "no-store",
    headers: {
      "Content-Type": "application/json",
      access_token: apiKey,
      "User-Agent": "Menuzi/1.0",
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const errorMessage = Array.isArray(data?.errors)
      ? data.errors
          .map((item: { description?: string; message?: string }) => {
            return item.description || item.message;
          })
          .filter(Boolean)
          .join(" | ")
      : data?.message || data?.error || "Erro ao comunicar com o Asaas.";

    throw new Error(errorMessage);
  }

  return data as T;
}

export function addDays(date: Date, days: number) {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

export function getNextSubscriptionEndDate(currentEndDate?: string | null) {
  const now = new Date();
  const currentEnd = currentEndDate ? new Date(currentEndDate) : null;
  const baseDate = currentEnd && currentEnd.getTime() > now.getTime() ? currentEnd : now;

  return addDays(baseDate, 30);
}

export function formatAsaasDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
