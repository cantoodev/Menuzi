import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWhatsAppIntegrationEnabled } from "@/lib/evolution";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import {
  WHATSAPP_PRO_REQUIRED_MESSAGE,
  canUseWhatsAppAutomation,
  getWhatsAppMonthlyMessageLimit,
} from "@/lib/plans";

type CompanyContext = {
  userId: string;
  companyId: string;
};

type CompanyRow = CompanyPlanData & {
  id: string;
};

async function getCompanyContext(): Promise<CompanyContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .limit(1);

  if (profileError) {
    throw new Error(profileError.message);
  }

  const companyId = profileData?.[0]?.company_id;

  if (!companyId) return null;

  return {
    userId: user.id,
    companyId,
  };
}

function getMonthStartDate() {
  const date = new Date();

  date.setDate(1);
  date.setHours(0, 0, 0, 0);

  return date.toISOString();
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Erro ao carregar configuração do WhatsApp.";
}

export async function GET() {
  try {
    if (!isWhatsAppIntegrationEnabled()) {
      return NextResponse.json(
        { error: "Integração WhatsApp desativada." },
        { status: 403 },
      );
    }

    const context = await getCompanyContext();

    if (!context) {
      return NextResponse.json(
        { error: "Usuário não autenticado." },
        { status: 401 },
      );
    }

    const supabaseAdmin = createAdminClient();

    const { data: companyData, error: companyError } = await supabaseAdmin
      .from("companies")
      .select(
        `
        id,
        plan_type,
        subscription_status,
        trial_starts_at,
        trial_ends_at,
        subscription_ends_at,
        blocked_at,
        blocked_reason
      `,
      )
      .eq("id", context.companyId)
      .limit(1);

    if (companyError) {
      return NextResponse.json({ error: companyError.message }, { status: 400 });
    }

    const company = (companyData?.[0] || null) as CompanyRow | null;

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 },
      );
    }

    const planAccess = getCompanyPlanAccess(company);
    const whatsappAvailable = canUseWhatsAppAutomation(planAccess);
    const monthlyMessageLimit = getWhatsAppMonthlyMessageLimit(planAccess);

    const planLabel = whatsappAvailable
      ? "Pro ativo"
      : planAccess.isTrialActive
        ? "Trial sem WhatsApp"
        : planAccess.planType === "pro"
          ? "Pro inativo"
          : "Básico";

    const { count: sentMessagesThisMonth, error: usageError } =
      await supabaseAdmin
        .from("whatsapp_message_logs")
        .select("id", { count: "exact", head: true })
        .eq("company_id", context.companyId)
        .eq("status", "sent")
        .gte("created_at", getMonthStartDate());

    if (usageError) {
      return NextResponse.json({ error: usageError.message }, { status: 400 });
    }

    const usedMessages = sentMessagesThisMonth || 0;

    const { data: instanceData, error: instanceError } = await supabaseAdmin
      .from("whatsapp_instances")
      .select(
        "id, company_id, instance_name, phone, status, last_qr_code, connected_at, disconnected_at, last_error, warmup_status, warmup_started_at, warmup_completed_at, warmup_checklist, daily_message_limit, last_test_sent_at, created_at, updated_at",
      )
      .eq("company_id", context.companyId)
      .limit(1);

    if (instanceError) {
      return NextResponse.json(
        { error: instanceError.message },
        { status: 400 },
      );
    }

    const { data: settingsData, error: settingsError } = await supabaseAdmin
      .from("whatsapp_automation_settings")
      .select(
        `
        id,
        company_id,
        enabled,
        send_on_order_accepted,
        send_on_order_preparing,
        send_on_order_ready,
        send_on_order_out_for_delivery,
        send_on_order_finished,
        send_on_payment_confirmed,
        monthly_message_limit,
        greeting_enabled,
        greeting_message,
        greeting_send_menu_link,
        created_at,
        updated_at
      `,
      )
      .eq("company_id", context.companyId)
      .limit(1);

    if (settingsError) {
      return NextResponse.json(
        { error: settingsError.message },
        { status: 400 },
      );
    }

    let settings = settingsData?.[0] || null;

    if (!settings) {
      const { data: createdSettings, error: createSettingsError } =
        await supabaseAdmin
          .from("whatsapp_automation_settings")
          .insert({
            company_id: context.companyId,
            monthly_message_limit: monthlyMessageLimit,
            greeting_enabled: false,
            greeting_message: null,
            greeting_send_menu_link: true,
          })
          .select(
            `
            id,
            company_id,
            enabled,
            send_on_order_accepted,
            send_on_order_preparing,
            send_on_order_ready,
            send_on_order_out_for_delivery,
            send_on_order_finished,
            send_on_payment_confirmed,
            monthly_message_limit,
            greeting_enabled,
            greeting_message,
            greeting_send_menu_link,
            created_at,
            updated_at
          `,
          )
          .single();

      if (createSettingsError) {
        return NextResponse.json(
          { error: createSettingsError.message },
          { status: 400 },
        );
      }

      settings = createdSettings;
    }

    const { data: logsData, error: logsError } = await supabaseAdmin
      .from("whatsapp_message_logs")
      .select(
        "id, event_type, to_phone, message, status, error_message, sent_at, created_at",
      )
      .eq("company_id", context.companyId)
      .order("created_at", { ascending: false })
      .limit(10);

    if (logsError) {
      return NextResponse.json({ error: logsError.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      instance: instanceData?.[0] || null,
      settings: {
        ...settings,
        monthly_message_limit: monthlyMessageLimit,
      },
      usage: {
        available: whatsappAvailable,
        plan_type: planAccess.planType,
        plan_label: planLabel,
        monthly_limit: monthlyMessageLimit,
        used: usedMessages,
        remaining: Math.max(monthlyMessageLimit - usedMessages, 0),
        blocked_reason: whatsappAvailable ? null : WHATSAPP_PRO_REQUIRED_MESSAGE,
      },
      logs: logsData || [],
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}