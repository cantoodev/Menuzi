import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getEvolutionConnectionState,
  getEvolutionStateLabel,
  isWhatsAppIntegrationEnabled,
  mapEvolutionStateToMenuziStatus,
} from "@/lib/evolution";

type CompanyContext = {
  userId: string;
  companyId: string;
};

type WhatsAppInstanceRow = {
  id: string;
  company_id: string;
  instance_name: string;
  phone: string | null;
  status: string;
  last_qr_code: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
  last_error: string | null;
  warmup_status: string | null;
  warmup_started_at: string | null;
  warmup_completed_at: string | null;
  warmup_completed_by: string | null;
  warmup_checklist: Record<string, unknown> | null;
  daily_message_limit: number | null;
  last_test_sent_at: string | null;
  created_at: string;
  updated_at: string;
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

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Erro ao verificar status do WhatsApp.";
}

function getConnectedAt(params: {
  previousStatus: string;
  nextStatus: string;
  currentConnectedAt: string | null;
}) {
  if (params.nextStatus !== "connected") return null;

  if (params.previousStatus === "connected" && params.currentConnectedAt) {
    return params.currentConnectedAt;
  }

  return new Date().toISOString();
}

function getDisconnectedAt(params: {
  previousStatus: string;
  nextStatus: string;
  currentDisconnectedAt: string | null;
}) {
  if (params.nextStatus !== "disconnected") return null;

  if (
    params.previousStatus === "disconnected" &&
    params.currentDisconnectedAt
  ) {
    return params.currentDisconnectedAt;
  }

  return new Date().toISOString();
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

    const { data: instanceData, error: instanceError } = await supabaseAdmin
      .from("whatsapp_instances")
      .select(
        `
        id,
        company_id,
        instance_name,
        phone,
        status,
        last_qr_code,
        connected_at,
        disconnected_at,
        last_error,
        warmup_status,
        warmup_started_at,
        warmup_completed_at,
        warmup_completed_by,
        warmup_checklist,
        daily_message_limit,
        last_test_sent_at,
        created_at,
        updated_at
      `,
      )
      .eq("company_id", context.companyId)
      .limit(1);

    if (instanceError) {
      return NextResponse.json(
        { error: instanceError.message },
        { status: 400 },
      );
    }

    const instance = (instanceData?.[0] || null) as WhatsAppInstanceRow | null;

    if (!instance) {
      return NextResponse.json(
        { error: "Nenhuma instância WhatsApp vinculada a esta empresa." },
        { status: 404 },
      );
    }

    const evolutionState = await getEvolutionConnectionState(
      instance.instance_name,
    );

    const providerState = getEvolutionStateLabel(evolutionState);
    const status = mapEvolutionStateToMenuziStatus(providerState);

    const { data: updatedInstance, error: updateError } = await supabaseAdmin
      .from("whatsapp_instances")
      .update({
        status,
        connected_at: getConnectedAt({
          previousStatus: instance.status,
          nextStatus: status,
          currentConnectedAt: instance.connected_at,
        }),
        disconnected_at: getDisconnectedAt({
          previousStatus: instance.status,
          nextStatus: status,
          currentDisconnectedAt: instance.disconnected_at,
        }),
        last_qr_code: status === "connected" ? null : instance.last_qr_code,
        last_error: status === "error" ? providerState : null,
      })
      .eq("id", instance.id)
      .select(
        `
        id,
        company_id,
        instance_name,
        phone,
        status,
        last_qr_code,
        connected_at,
        disconnected_at,
        last_error,
        warmup_status,
        warmup_started_at,
        warmup_completed_at,
        warmup_completed_by,
        warmup_checklist,
        daily_message_limit,
        last_test_sent_at,
        created_at,
        updated_at
      `,
      )
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      instance: updatedInstance,
      instance_name: instance.instance_name,
      status,
      provider_state: providerState,
      provider_response: evolutionState,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}
