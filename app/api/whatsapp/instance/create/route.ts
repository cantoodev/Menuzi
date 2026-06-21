import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  connectEvolutionInstance,
  createEvolutionInstance,
  extractEvolutionPairingCode,
  extractEvolutionQrCode,
  getEvolutionConnectionState,
  getEvolutionStateLabel,
  isValidWhatsAppNumber,
  isWhatsAppIntegrationEnabled,
  mapEvolutionStateToMenuziStatus,
  normalizeWhatsAppNumber,
} from "@/lib/evolution";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import {
  WHATSAPP_PRO_REQUIRED_MESSAGE,
  canUseWhatsAppAutomation,
} from "@/lib/plans";

type CompanyContext = {
  userId: string;
  companyId: string;
};

type CreateInstanceBody = {
  phone?: unknown;
};

type WhatsAppInstanceRow = {
  id: string;
  company_id: string;
  instance_name: string;
  phone: string | null;
  status: string;
  last_qr_code: string | null;
  warmup_status: string | null;
  warmup_started_at: string | null;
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

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Erro ao criar instância do WhatsApp.";
}

function generateInstanceName(companyId: string) {
  const shortId = companyId.replace(/-/g, "").slice(0, 16);

  return `menuzi_${shortId}`;
}

function isInstanceAlreadyExistsError(error: unknown) {
  const message = getErrorMessage(error).toLowerCase();

  return (
    message.includes("already exists") ||
    message.includes("already in use") ||
    message.includes("já existe") ||
    message.includes("existe")
  );
}

async function getExistingInstance(companyId: string) {
  const supabaseAdmin = createAdminClient();

  const { data, error } = await supabaseAdmin
    .from("whatsapp_instances")
    .select("id, company_id, instance_name, phone, status, last_qr_code, warmup_status, warmup_started_at")
    .eq("company_id", companyId)
    .limit(1);

  if (error) {
    throw new Error(error.message);
  }

  return (data?.[0] || null) as WhatsAppInstanceRow | null;
}

export async function POST(request: Request) {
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
      | CreateInstanceBody
      | null;

    const rawPhone = String(body?.phone || "").trim();
    const phone = rawPhone ? normalizeWhatsAppNumber(rawPhone) : "";

    if (phone && !isValidWhatsAppNumber(phone)) {
      return NextResponse.json(
        {
          error:
            "Informe um WhatsApp válido com DDD. Exemplo: 31999999999 ou 5531999999999.",
        },
        { status: 400 },
      );
    }

    const supabaseAdmin = createAdminClient();

    const existingInstance = await getExistingInstance(context.companyId);
    const instanceName =
      existingInstance?.instance_name || generateInstanceName(context.companyId);

    let createResponse: unknown = null;

    if (!existingInstance) {
      try {
        createResponse = await createEvolutionInstance({
          instanceName,
          phone: phone || null,
        });
      } catch (error) {
        if (!isInstanceAlreadyExistsError(error)) {
          throw error;
        }
      }
    }

    const connectResponse = await connectEvolutionInstance(
      instanceName,
      phone || existingInstance?.phone || null,
    );

    const qrCode =
      extractEvolutionQrCode(connectResponse) ||
      extractEvolutionQrCode(createResponse) ||
      null;

    const pairingCode =
      extractEvolutionPairingCode(connectResponse) ||
      extractEvolutionPairingCode(createResponse);

    let providerState = qrCode ? "qrcode" : "created";
    let status = qrCode ? "qrcode" : "created";

    try {
      const evolutionState = await getEvolutionConnectionState(instanceName);

      providerState = getEvolutionStateLabel(evolutionState);
      status = mapEvolutionStateToMenuziStatus(providerState);
    } catch {
      // Se a instância acabou de ser criada e ainda não possui estado aberto,
      // mantemos status de QR Code/criada.
    }

    const now = new Date().toISOString();

    const warmupPayload =
      existingInstance?.warmup_status === "completed"
        ? {}
        : {
            warmup_status: "warming_up",
            warmup_started_at: existingInstance?.warmup_started_at || now,
            warmup_completed_at: null,
            warmup_completed_by: null,
            daily_message_limit: 10,
          };

    const { data: instanceData, error: upsertError } = await supabaseAdmin
      .from("whatsapp_instances")
      .upsert(
        {
          company_id: context.companyId,
          created_by: context.userId,
          instance_name: instanceName,
          phone: phone || existingInstance?.phone || null,
          status,
          last_qr_code: qrCode,
          last_error: null,
          connected_at: status === "connected" ? now : null,
          disconnected_at: status === "disconnected" ? now : null,
          ...warmupPayload,
        },
        {
          onConflict: "company_id",
        },
      )
      .select(
        "id, company_id, instance_name, phone, status, last_qr_code, connected_at, disconnected_at, last_error, warmup_status, warmup_started_at, warmup_completed_at, warmup_checklist, daily_message_limit, last_test_sent_at, created_at, updated_at",
      )
      .single();

    if (upsertError) {
      return NextResponse.json({ error: upsertError.message }, { status: 400 });
    }

    await supabaseAdmin
      .from("whatsapp_automation_settings")
      .upsert(
        {
          company_id: context.companyId,
        },
        {
          onConflict: "company_id",
        },
      );

    return NextResponse.json({
      success: true,
      instance: instanceData,
      qrCode,
      pairingCode,
      provider_state: providerState,
      provider_response: {
        create: createResponse,
        connect: connectResponse,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}