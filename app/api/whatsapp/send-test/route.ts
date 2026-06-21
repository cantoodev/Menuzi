import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getEvolutionConnectionState,
  getEvolutionStateLabel,
  isValidWhatsAppNumber,
  isWhatsAppIntegrationEnabled,
  mapEvolutionStateToMenuziStatus,
  normalizeWhatsAppNumber,
  sendEvolutionTextMessage,
} from "@/lib/evolution";
import { getCompanyPlanAccess, type CompanyPlanData } from "@/lib/plan";
import {
  WHATSAPP_PRO_REQUIRED_MESSAGE,
  canUseWhatsAppAutomation,
} from "@/lib/plans";

const SAFE_TEST_DEFAULT_MESSAGE = `Olá! Esta é uma mensagem de teste do restaurante pelo Menuzi.

Quando seu pedido for atualizado, você poderá receber avisos por aqui.`;

const TEST_MESSAGE_COOLDOWN_SECONDS = 60;

type CompanyContext = {
  userId: string;
  companyId: string;
};

type SendTestBody = {
  instanceName?: unknown;
  number?: unknown;
  message?: unknown;
  safeTestConfirmed?: unknown;
};

type WhatsAppInstanceRow = {
  id: string;
  instance_name: string;
  status: string;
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
    : "Erro ao enviar mensagem de teste.";
}

async function getExistingInstance(companyId: string) {
  const supabaseAdmin = createAdminClient();

  const { data, error } = await supabaseAdmin
    .from("whatsapp_instances")
    .select("id, instance_name, status")
    .eq("company_id", companyId)
    .limit(1);

  if (error) {
    throw new Error(error.message);
  }

  return (data?.[0] || null) as WhatsAppInstanceRow | null;
}

async function upsertCompanyInstance(params: {
  companyId: string;
  userId: string;
  instanceName: string;
  status: string;
}) {
  const supabaseAdmin = createAdminClient();

  const { data, error } = await supabaseAdmin
    .from("whatsapp_instances")
    .upsert(
      {
        company_id: params.companyId,
        created_by: params.userId,
        instance_name: params.instanceName,
        status: params.status,
        last_error: null,
      },
      {
        onConflict: "company_id",
      },
    )
    .select("id, instance_name, status")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as WhatsAppInstanceRow;
}

async function createMessageLog(params: {
  companyId: string;
  instanceId: string | null;
  toPhone: string;
  message: string;
  status: "sent" | "failed" | "skipped";
  providerResponse?: unknown;
  errorMessage?: string | null;
}) {
  const supabaseAdmin = createAdminClient();

  await supabaseAdmin.from("whatsapp_message_logs").insert({
    company_id: params.companyId,
    whatsapp_instance_id: params.instanceId,
    order_id: null,
    event_type: "test_message",
    to_phone: params.toPhone,
    message: params.message,
    status: params.status,
    provider_response: params.providerResponse || null,
    error_message: params.errorMessage || null,
    sent_at: params.status === "sent" ? new Date().toISOString() : null,
  });
}

async function hasRecentSentTestMessage(companyId: string) {
  const supabaseAdmin = createAdminClient();
  const cooldownStart = new Date(
    Date.now() - TEST_MESSAGE_COOLDOWN_SECONDS * 1000,
  ).toISOString();

  const { count, error } = await supabaseAdmin
    .from("whatsapp_message_logs")
    .select("id", { count: "exact", head: true })
    .eq("company_id", companyId)
    .eq("event_type", "test_message")
    .eq("status", "sent")
    .gte("created_at", cooldownStart);

  if (error) {
    throw new Error(error.message);
  }

  return Number(count || 0) > 0;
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

    const body = (await request.json().catch(() => null)) as SendTestBody | null;

    const rawInstanceName = String(body?.instanceName || "").trim();
    const rawNumber = String(body?.number || "").trim();
    const message =
      String(body?.message || "").trim() || SAFE_TEST_DEFAULT_MESSAGE;
    const safeTestConfirmed = body?.safeTestConfirmed === true;

    if (!safeTestConfirmed) {
      return NextResponse.json(
        {
          error:
            "Confirme que o número de teste já conversou com o WhatsApp da empresa antes de enviar.",
        },
        { status: 400 },
      );
    }

    if (!rawNumber) {
      return NextResponse.json(
        { error: "Informe o número para envio do teste." },
        { status: 400 },
      );
    }

    const number = normalizeWhatsAppNumber(rawNumber);

    if (!isValidWhatsAppNumber(number)) {
      return NextResponse.json(
        {
          error:
            "Informe um WhatsApp válido com DDD. Exemplo: 31999999999 ou 5531999999999.",
        },
        { status: 400 },
      );
    }

    const existingInstance = await getExistingInstance(context.companyId);
    const instanceName = rawInstanceName || existingInstance?.instance_name;

    if (!instanceName) {
      return NextResponse.json(
        {
          error:
            "Nenhuma instância informada ou vinculada. Envie instanceName no primeiro teste.",
        },
        { status: 400 },
      );
    }

    const evolutionState = await getEvolutionConnectionState(instanceName);
    const providerState = getEvolutionStateLabel(evolutionState);
    const status = mapEvolutionStateToMenuziStatus(providerState);

    const instance = await upsertCompanyInstance({
      companyId: context.companyId,
      userId: context.userId,
      instanceName,
      status,
    });

    if (status !== "connected") {
      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        toPhone: number,
        message,
        status: "skipped",
        providerResponse: evolutionState,
        errorMessage: `Instância não conectada. Estado atual: ${providerState}`,
      });

      return NextResponse.json(
        {
          error: `Instância não conectada. Estado atual: ${providerState}`,
          instance_name: instanceName,
          status,
          provider_state: providerState,
        },
        { status: 400 },
      );
    }

    const hasRecentTest = await hasRecentSentTestMessage(context.companyId);

    if (hasRecentTest) {
      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        toPhone: number,
        message,
        status: "skipped",
        errorMessage: `Aguarde ${TEST_MESSAGE_COOLDOWN_SECONDS} segundos entre testes de envio.`,
      });

      return NextResponse.json(
        {
          error: `Aguarde ${TEST_MESSAGE_COOLDOWN_SECONDS} segundos entre testes de envio.`,
        },
        { status: 429 },
      );
    }

    try {
      const providerResponse = await sendEvolutionTextMessage({
        instanceName,
        number,
        text: message,
      });

      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        toPhone: number,
        message,
        status: "sent",
        providerResponse,
      });

      return NextResponse.json({
        success: true,
        message: "Mensagem de teste enviada com sucesso.",
        instance_name: instanceName,
        to_phone: number,
        provider_response: providerResponse,
      });
    } catch (sendError) {
      const errorMessage = getErrorMessage(sendError);

      await createMessageLog({
        companyId: context.companyId,
        instanceId: instance.id,
        toPhone: number,
        message,
        status: "failed",
        errorMessage,
      });

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}