"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

type PlanType = "basic" | "pro";

type AdminSupabaseClient = Awaited<ReturnType<typeof createClient>>;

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

  return { supabase, userId: user.id };
}

function formatDate(date: string | null) {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getPlanLabel(planType: PlanType | null) {
  if (planType === "pro") return "Pro";

  return "Básico";
}

async function recordAdminCompanyEvent(
  supabase: AdminSupabaseClient,
  params: {
    companyId: string;
    actorId: string | null;
    eventType: string;
    title: string;
    description?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  await supabase.rpc("create_admin_company_event", {
    p_company_id: params.companyId,
    p_actor_id: params.actorId,
    p_event_type: params.eventType,
    p_title: params.title,
    p_description: params.description || null,
    p_metadata: params.metadata || {},
  });
}

function revalidateAdminCompanies(companyId?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/empresas");

  if (companyId) {
    revalidatePath(`/admin/empresas/${companyId}`);
  }
}

export async function extendTrial(formData: FormData) {
  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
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
    actorId: userId,
    eventType: "trial_extended",
    title: `Trial prorrogado por ${days} dia(s)`,
    description: `Novo vencimento do trial: ${formatDate(baseDate.toISOString())}.`,
    metadata: { days, trial_ends_at: baseDate.toISOString() },
  });

  revalidateAdminCompanies(companyId);
}

export async function activateBasicCompany(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const companyId = String(formData.get("companyId") || "");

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
    actorId: userId,
    eventType: "plan_activated",
    title: "Plano Básico ativado por 30 dias",
    description: `Assinatura ativa até ${formatDate(subscriptionEndsAt.toISOString())}.`,
    metadata: {
      plan_type: "basic",
      subscription_ends_at: subscriptionEndsAt.toISOString(),
    },
  });

  revalidateAdminCompanies(companyId);
}

export async function activateProCompany(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const companyId = String(formData.get("companyId") || "");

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
    actorId: userId,
    eventType: "plan_activated",
    title: "Plano Pro ativado por 30 dias",
    description: `Assinatura ativa até ${formatDate(subscriptionEndsAt.toISOString())}.`,
    metadata: {
      plan_type: "pro",
      subscription_ends_at: subscriptionEndsAt.toISOString(),
    },
  });

  revalidateAdminCompanies(companyId);
}

export async function renewSubscription(formData: FormData) {
  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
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
    actorId: userId,
    eventType: "subscription_renewed",
    title: `Plano ${getPlanLabel(planType)} renovado por ${days} dia(s)`,
    description: `Novo vencimento da assinatura: ${formatDate(baseDate.toISOString())}.`,
    metadata: {
      plan_type: planType,
      days,
      subscription_ends_at: baseDate.toISOString(),
    },
  });

  revalidateAdminCompanies(companyId);
}

export async function expireCompany(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const companyId = String(formData.get("companyId") || "");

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
    actorId: userId,
    eventType: "company_expired",
    title: "Empresa expirada manualmente",
    description: "Trial e assinatura foram encerrados manualmente.",
    metadata: { expired_at: now },
  });

  revalidateAdminCompanies(companyId);
}

export async function cancelCompany(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const companyId = String(formData.get("companyId") || "");

  if (!companyId) return;

  await supabase
    .from("companies")
    .update({
      subscription_status: "canceled",
    })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "company_canceled",
    title: "Empresa cancelada",
    description: "Assinatura/conta marcada como cancelada manualmente.",
  });

  revalidateAdminCompanies(companyId);
}

export async function blockCompany(formData: FormData) {
  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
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
    actorId: userId,
    eventType: "company_blocked",
    title: "Empresa bloqueada",
    description: reason,
    metadata: { blocked_at: blockedAt },
  });

  revalidateAdminCompanies(companyId);
}

export async function unblockCompany(formData: FormData) {
  const { supabase, userId } = await requireAdmin();
  const companyId = String(formData.get("companyId") || "");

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
    actorId: userId,
    eventType: "company_unblocked",
    title: "Empresa desbloqueada",
    description: "Bloqueio removido manualmente pelo administrador.",
  });

  revalidateAdminCompanies(companyId);
}

export async function updateCompanyPlan(formData: FormData) {
  const { supabase, userId } = await requireAdmin();

  const companyId = String(formData.get("companyId") || "");
  const planType = String(formData.get("planType") || "") as PlanType;

  if (!companyId) return;
  if (planType !== "basic" && planType !== "pro") return;

  await supabase
    .from("companies")
    .update({ plan_type: planType })
    .eq("id", companyId);

  await recordAdminCompanyEvent(supabase, {
    companyId,
    actorId: userId,
    eventType: "plan_changed",
    title: `Plano alterado para ${getPlanLabel(planType)}`,
    description: "Plano da empresa alterado manualmente pelo administrador.",
    metadata: { plan_type: planType },
  });

  revalidateAdminCompanies(companyId);
}
