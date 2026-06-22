"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

type WarmupChecklist = {
  businessProfileCompleted: boolean;
  businessPhotoLogoConfigured: boolean;
  businessNameDescriptionConfigured: boolean;
  manualConversationsDone: boolean;
  onlyOrderMessages: boolean;
  noPromotionalMessages: boolean;
};

const completedWarmupChecklist: WarmupChecklist = {
  businessProfileCompleted: true,
  businessPhotoLogoConfigured: true,
  businessNameDescriptionConfigured: true,
  manualConversationsDone: true,
  onlyOrderMessages: true,
  noPromotionalMessages: true,
};

async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/admin/whatsapp");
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

  return {
    userId: user.id,
  };
}

function getCompanyId(formData: FormData) {
  return String(formData.get("companyId") || "").trim();
}

function getBooleanFormValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return value === "on" || value === "true" || value === "1";
}

function getMonthlyLimit(value: FormDataEntryValue | null) {
  const parsedValue = Number(value || 0);

  if (Number.isNaN(parsedValue) || parsedValue < 0) {
    return 0;
  }

  return Math.min(Math.floor(parsedValue), 100000);
}

async function getCompanyName(
  supabaseAdmin: AdminSupabaseClient,
  companyId: string,
) {
  const { data } = await supabaseAdmin
    .from("companies")
    .select("name")
    .eq("id", companyId)
    .limit(1);

  return data?.[0]?.name || "Empresa";
}

async function recordAdminCompanyEvent(
  supabaseAdmin: AdminSupabaseClient,
  params: {
    companyId: string;
    actorId: string | null;
    eventType: string;
    title: string;
    description?: string | null;
    metadata?: Record<string, unknown>;
  },
) {
  await supabaseAdmin.rpc("create_admin_company_event", {
    p_company_id: params.companyId,
    p_actor_id: params.actorId,
    p_event_type: params.eventType,
    p_title: params.title,
    p_description: params.description || null,
    p_metadata: params.metadata || {},
  });
}

function revalidateWhatsAppAdmin(companyId?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/whatsapp");

  if (companyId) {
    revalidatePath(`/admin/whatsapp/${companyId}`);
    revalidatePath(`/admin/empresas/${companyId}`);
  }
}

async function upsertWhatsAppSettings(
  supabaseAdmin: AdminSupabaseClient,
  companyId: string,
  payload: Record<string, unknown>,
) {
  const { error } = await supabaseAdmin
    .from("whatsapp_automation_settings")
    .upsert(
      {
        company_id: companyId,
        ...payload,
      },
      {
        onConflict: "company_id",
      },
    );

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateWhatsAppMonthlyLimit(formData: FormData) {
  const { userId } = await requireAdmin();
  const companyId = getCompanyId(formData);
  const monthlyLimit = getMonthlyLimit(formData.get("monthlyMessageLimit"));

  if (!companyId) return;

  const supabaseAdmin = createAdminClient();
  const companyName = await getCompanyName(supabaseAdmin, companyId);

  await upsertWhatsAppSettings(supabaseAdmin, companyId, {
    monthly_message_limit: monthlyLimit,
  });

  await recordAdminCompanyEvent(supabaseAdmin, {
    companyId,
    actorId: userId,
    eventType: "whatsapp_monthly_limit_updated",
    title: "Limite mensal do WhatsApp alterado",
    description: `${companyName} agora possui limite mensal de ${monthlyLimit} mensagem(ns).`,
    metadata: {
      monthly_message_limit: monthlyLimit,
    },
  });

  revalidateWhatsAppAdmin(companyId);
}

export async function updateWhatsAppGreetingSettings(formData: FormData) {
  const { userId } = await requireAdmin();
  const companyId = getCompanyId(formData);

  if (!companyId) return;

  const greetingEnabled = getBooleanFormValue(formData, "greetingEnabled");
  const greetingSendMenuLink = getBooleanFormValue(
    formData,
    "greetingSendMenuLink",
  );

  const supabaseAdmin = createAdminClient();

  await upsertWhatsAppSettings(supabaseAdmin, companyId, {
    greeting_enabled: greetingEnabled,
    greeting_send_menu_link: greetingSendMenuLink,
  });

  await recordAdminCompanyEvent(supabaseAdmin, {
    companyId,
    actorId: userId,
    eventType: "whatsapp_greeting_settings_updated",
    title: greetingEnabled
      ? "Saudação automática ativada"
      : "Saudação automática desativada",
    description: "Configuração alterada pelo painel administrativo.",
    metadata: {
      greeting_enabled: greetingEnabled,
      greeting_send_menu_link: greetingSendMenuLink,
    },
  });

  revalidateWhatsAppAdmin(companyId);
}

export async function disableWhatsAppAutomations(formData: FormData) {
  const { userId } = await requireAdmin();
  const companyId = getCompanyId(formData);

  if (!companyId) return;

  const supabaseAdmin = createAdminClient();

  await upsertWhatsAppSettings(supabaseAdmin, companyId, {
    enabled: false,
    greeting_enabled: false,
  });

  await recordAdminCompanyEvent(supabaseAdmin, {
    companyId,
    actorId: userId,
    eventType: "whatsapp_automations_disabled",
    title: "Automações de WhatsApp desativadas",
    description:
      "Automações de pedido e saudação automática foram desativadas pelo administrador.",
  });

  revalidateWhatsAppAdmin(companyId);
}

export async function completeWhatsAppWarmup(formData: FormData) {
  const { userId } = await requireAdmin();
  const companyId = getCompanyId(formData);

  if (!companyId) return;

  const supabaseAdmin = createAdminClient();
  const now = new Date().toISOString();

  const { error } = await supabaseAdmin
    .from("whatsapp_instances")
    .update({
      warmup_status: "completed",
      warmup_completed_at: now,
      warmup_completed_by: userId,
      warmup_checklist: completedWarmupChecklist,
      last_error: null,
    })
    .eq("company_id", companyId);

  if (error) {
    throw new Error(error.message);
  }

  await recordAdminCompanyEvent(supabaseAdmin, {
    companyId,
    actorId: userId,
    eventType: "whatsapp_warmup_completed_by_admin",
    title: "Aquecimento do WhatsApp concluído pelo admin",
    description:
      "O administrador marcou o aquecimento como concluído e liberou as automações da integração.",
    metadata: {
      warmup_status: "completed",
      completed_at: now,
    },
  });

  revalidateWhatsAppAdmin(companyId);
}

export async function resetWhatsAppWarmup(formData: FormData) {
  const { userId } = await requireAdmin();
  const companyId = getCompanyId(formData);

  if (!companyId) return;

  const supabaseAdmin = createAdminClient();

  const { error } = await supabaseAdmin
    .from("whatsapp_instances")
    .update({
      warmup_status: "warming_up",
      warmup_started_at: new Date().toISOString(),
      warmup_completed_at: null,
      warmup_completed_by: null,
      warmup_checklist: {},
    })
    .eq("company_id", companyId);

  if (error) {
    throw new Error(error.message);
  }

  await recordAdminCompanyEvent(supabaseAdmin, {
    companyId,
    actorId: userId,
    eventType: "whatsapp_warmup_reset_by_admin",
    title: "Aquecimento do WhatsApp reiniciado",
    description:
      "O administrador reiniciou o aquecimento da integração WhatsApp desta empresa.",
    metadata: {
      warmup_status: "warming_up",
    },
  });

  revalidateWhatsAppAdmin(companyId);
}

export async function restrictCompanyWhatsApp(formData: FormData) {
  const { userId } = await requireAdmin();
  const companyId = getCompanyId(formData);
  const reason = String(formData.get("restrictionReason") || "").trim();

  if (!companyId) return;

  const restrictionReason =
    reason || "WhatsApp restringido manualmente pelo administrador do Menuzi.";

  const supabaseAdmin = createAdminClient();

  const { error: instanceError } = await supabaseAdmin
    .from("whatsapp_instances")
    .update({
      warmup_status: "restricted",
      last_error: restrictionReason,
    })
    .eq("company_id", companyId);

  if (instanceError) {
    throw new Error(instanceError.message);
  }

  await upsertWhatsAppSettings(supabaseAdmin, companyId, {
    enabled: false,
    greeting_enabled: false,
  });

  await recordAdminCompanyEvent(supabaseAdmin, {
    companyId,
    actorId: userId,
    eventType: "whatsapp_restricted_by_admin",
    title: "WhatsApp restringido pelo admin",
    description: restrictionReason,
    metadata: {
      warmup_status: "restricted",
      reason: restrictionReason,
    },
  });

  revalidateWhatsAppAdmin(companyId);
}

export async function releaseCompanyWhatsAppRestriction(formData: FormData) {
  const { userId } = await requireAdmin();
  const companyId = getCompanyId(formData);

  if (!companyId) return;

  const supabaseAdmin = createAdminClient();
  const now = new Date().toISOString();

  const { error } = await supabaseAdmin
    .from("whatsapp_instances")
    .update({
      warmup_status: "completed",
      warmup_completed_at: now,
      warmup_completed_by: userId,
      warmup_checklist: completedWarmupChecklist,
      last_error: null,
    })
    .eq("company_id", companyId);

  if (error) {
    throw new Error(error.message);
  }

  await recordAdminCompanyEvent(supabaseAdmin, {
    companyId,
    actorId: userId,
    eventType: "whatsapp_restriction_released_by_admin",
    title: "Restrição do WhatsApp removida",
    description:
      "O administrador removeu a restrição e marcou o aquecimento como concluído.",
    metadata: {
      warmup_status: "completed",
      released_at: now,
    },
  });

  revalidateWhatsAppAdmin(companyId);
}
