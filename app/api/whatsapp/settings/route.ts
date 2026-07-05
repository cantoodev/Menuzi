import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWhatsAppIntegrationEnabled } from "@/lib/evolution";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import {
  WHATSAPP_PRO_REQUIRED_MESSAGE,
  canUseWhatsAppAutomation,
} from "@/lib/plans";

type CompanyContext = {
  userId: string;
  companyId: string;
};

type CompanyRow = CompanyPlanData & {
  id: string;
};

type SettingsBody = {
  enabled?: unknown;
  send_on_order_accepted?: unknown;
  send_on_order_preparing?: unknown;
  send_on_order_ready?: unknown;
  send_on_order_out_for_delivery?: unknown;
  send_on_order_finished?: unknown;
  send_on_payment_confirmed?: unknown;
  monthly_message_limit?: unknown;
  greeting_enabled?: unknown;
  greeting_message?: unknown;
  greeting_send_menu_link?: unknown;
};

const DEFAULT_GREETING_MESSAGE = `Olá! Seja bem-vindo ao {{restaurante}} 👋

Para fazer seu pedido, acesse nosso cardápio digital:
{{cardapio_link}}

Se precisar de ajuda, nossa equipe já te responde por aqui.`;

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

async function canCurrentCompanyUseWhatsApp(companyId: string) {
  const supabaseAdmin = createAdminClient();

  const { data, error } = await supabaseAdmin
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
    .eq("id", companyId)
    .limit(1);

  if (error) {
    throw new Error(error.message);
  }

  const company = (data?.[0] || null) as CompanyRow | null;

  if (!company) return false;

  const access = getCompanyPlanAccess(company);

  return canUseWhatsAppAutomation(access);
}

function getBoolean(value: unknown, fallback: boolean) {
  if (typeof value === "boolean") return value;

  return fallback;
}

function getText(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;

  const text = value.trim();

  if (!text) return fallback;

  return text.slice(0, 1200);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Erro ao salvar automações do WhatsApp.";
}

export async function PATCH(request: Request) {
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

    const whatsappAvailable = await canCurrentCompanyUseWhatsApp(
      context.companyId,
    );

    if (!whatsappAvailable) {
      return NextResponse.json(
        { error: WHATSAPP_PRO_REQUIRED_MESSAGE },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as
      | SettingsBody
      | null;

    if (!body) {
      return NextResponse.json(
        { error: "Dados inválidos." },
        { status: 400 },
      );
    }

    const supabaseAdmin = createAdminClient();

    const payload = {
      company_id: context.companyId,
      enabled: getBoolean(body.enabled, false),
      send_on_order_accepted: getBoolean(body.send_on_order_accepted, true),
      send_on_order_preparing: getBoolean(body.send_on_order_preparing, true),
      send_on_order_ready: getBoolean(body.send_on_order_ready, true),
      send_on_order_out_for_delivery: getBoolean(
        body.send_on_order_out_for_delivery,
        true,
      ),
      send_on_order_finished: getBoolean(body.send_on_order_finished, false),
      send_on_payment_confirmed: false,
      greeting_enabled: getBoolean(body.greeting_enabled, false),
      greeting_message: getText(body.greeting_message, DEFAULT_GREETING_MESSAGE),
      greeting_send_menu_link: getBoolean(body.greeting_send_menu_link, true),
    };

    const { data, error } = await supabaseAdmin
      .from("whatsapp_automation_settings")
      .upsert(payload, {
        onConflict: "company_id",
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

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      settings: data,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}