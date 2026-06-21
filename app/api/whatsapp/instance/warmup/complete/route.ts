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

type WarmupChecklist = {
  businessProfileCompleted?: unknown;
  businessPhotoLogoConfigured?: unknown;
  businessNameDescriptionConfigured?: unknown;
  manualConversationsDone?: unknown;
  onlyOrderMessages?: unknown;
  noPromotionalMessages?: unknown;
};

type CompleteWarmupBody = {
  checklist?: WarmupChecklist;
};

const requiredChecklistKeys: Array<keyof Required<WarmupChecklist>> = [
  "businessProfileCompleted",
  "businessPhotoLogoConfigured",
  "businessNameDescriptionConfigured",
  "manualConversationsDone",
  "onlyOrderMessages",
  "noPromotionalMessages",
];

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
    : "Erro ao concluir aquecimento do WhatsApp.";
}

function normalizeChecklist(checklist: WarmupChecklist | undefined) {
  return requiredChecklistKeys.reduce<Record<string, boolean>>((acc, key) => {
    acc[key] = checklist?.[key] === true;

    return acc;
  }, {});
}

function isChecklistCompleted(checklist: Record<string, boolean>) {
  return requiredChecklistKeys.every((key) => checklist[key] === true);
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
      | CompleteWarmupBody
      | null;

    const checklist = normalizeChecklist(body?.checklist);

    if (!isChecklistCompleted(checklist)) {
      return NextResponse.json(
        { error: "Conclua todos os itens do checklist antes de liberar as automações." },
        { status: 400 },
      );
    }

    const supabaseAdmin = createAdminClient();

    const { data: instanceData, error: instanceError } = await supabaseAdmin
      .from("whatsapp_instances")
      .select("id, status")
      .eq("company_id", context.companyId)
      .limit(1);

    if (instanceError) {
      return NextResponse.json(
        { error: instanceError.message },
        { status: 400 },
      );
    }

    const instance = instanceData?.[0] || null;

    if (!instance) {
      return NextResponse.json(
        { error: "Nenhuma instância WhatsApp vinculada a esta empresa." },
        { status: 404 },
      );
    }

    if (instance.status !== "connected") {
      return NextResponse.json(
        { error: "Conecte o WhatsApp antes de concluir o aquecimento." },
        { status: 400 },
      );
    }

    const { data: updatedInstance, error: updateError } = await supabaseAdmin
      .from("whatsapp_instances")
      .update({
        warmup_status: "completed",
        warmup_completed_at: new Date().toISOString(),
        warmup_completed_by: context.userId,
        warmup_checklist: checklist,
        last_error: null,
      })
      .eq("id", instance.id)
      .select(
        "id, company_id, instance_name, phone, status, last_qr_code, connected_at, disconnected_at, last_error, warmup_status, warmup_started_at, warmup_completed_at, warmup_checklist, daily_message_limit, last_test_sent_at, created_at, updated_at",
      )
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      instance: updatedInstance,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}
